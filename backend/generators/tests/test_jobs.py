import uuid

import pytest

from billing.models import Plan
from billing.services import remaining
from documents.models import Document
from generators.models import GenerationJob
from generators.tests.conftest import FLAKY

pytestmark = pytest.mark.django_db

URL = "/api/v1/generation-jobs/"


def payload(**params):
    return {"generator_type": "echo", "language": "ky", "parameters": {"topic": "Бөлчөктөр", **params}}


def test_create_job_returns_202_queued_shape(auth, settings):
    settings.CELERY_TASK_ALWAYS_EAGER = False
    from unittest.mock import patch

    with patch("generators.views.run_generation.delay") as delay:
        r = auth.post(URL, payload(), format="json")
    assert r.status_code == 202, r.content
    body = r.json()
    assert set(body) >= {"id", "status", "created_at"}
    assert body["status"] == "queued"
    delay.assert_called_once_with(body["id"])


def test_eager_job_completes_and_creates_document(auth, user):
    r = auth.post(URL, payload(), format="json")
    job = auth.get(URL + r.json()["id"] + "/").json()
    assert job["status"] == "completed", job
    d = Document.objects.get(id=job["document_id"])
    assert d.owner == user and d.title == "Echo: Бөлчөктөр" and d.language == "ky"
    assert d.content["content"][1]["content"][0]["text"] == "Бөлчөктөр full"
    assert d.source_job_id == uuid.UUID(job["id"])


def test_same_idempotency_key_returns_same_job_and_charges_once(auth, user):
    key = str(uuid.uuid4())
    r1 = auth.post(URL, payload(), format="json", HTTP_IDEMPOTENCY_KEY=key)
    r2 = auth.post(URL, payload(), format="json", HTTP_IDEMPOTENCY_KEY=key)
    assert r1.json()["id"] == r2.json()["id"]
    assert GenerationJob.objects.count() == 1
    assert remaining(user) == 19


def test_limit_exceeded_402_and_no_job_created(auth):
    Plan.objects.filter(code="free").update(monthly_generations=0)
    r = auth.post(URL, payload(), format="json")
    assert r.status_code == 402
    assert r.json()["code"] == "limit_exceeded"
    assert GenerationJob.objects.count() == 0


def test_generator_not_in_plan_403(auth):
    Plan.objects.filter(code="free").update(allowed_generators=["ktp"])
    r = auth.post(URL, payload(), format="json")
    assert r.status_code == 403 and r.json()["code"] == "generator_not_in_plan"


def test_invalid_params_400_and_no_charge(auth, user):
    r = auth.post(URL, payload(count=99), format="json")
    assert r.status_code == 400
    assert "count" in r.json()["parameters"]
    assert remaining(user) == 20


def test_unknown_generator_and_language_400(auth):
    assert auth.post(URL, {**payload(), "generator_type": "nope"}, format="json").status_code == 400
    assert auth.post(URL, {**payload(), "language": "en"}, format="json").status_code == 400


def test_provider_failure_marks_failed_and_refunds(auth, user):
    existing = auth.post("/api/v1/documents/", {"title": "Сакталган", "doc_type": "custom", "language": "ky", "content": {"type": "doc", "content": []}}, format="json").json()
    r = auth.post(URL, payload(topic="__fail__"), format="json")
    job = auth.get(URL + r.json()["id"] + "/").json()
    assert job["status"] == "failed"
    assert job["error_code"] == "provider_error"
    assert job["document_id"] is None
    assert remaining(user) == 20
    assert Document.objects.filter(id=existing["id"]).exists()


def test_retryable_error_retries_then_succeeds(auth):
    FLAKY["fails_left"] = 1
    r = auth.post(URL, {**payload(), "generator_type": "flaky"}, format="json")
    job = GenerationJob.objects.get(id=r.json()["id"])
    assert job.status == "completed" and job.attempts == 2


def test_retryable_error_gives_up_after_3_attempts(auth, user):
    FLAKY["fails_left"] = 10
    r = auth.post(URL, {**payload(), "generator_type": "flaky"}, format="json")
    job = GenerationJob.objects.get(id=r.json()["id"])
    FLAKY["fails_left"] = 0
    assert job.status == "failed" and job.attempts == 3
    assert remaining(user) == 20


def test_cancel_queued_refunds(auth, user, settings):
    settings.CELERY_TASK_ALWAYS_EAGER = False
    from unittest.mock import patch

    with patch("generators.views.run_generation.delay"):
        jid = auth.post(URL, payload(), format="json").json()["id"]
    assert remaining(user) == 19
    r = auth.post(URL + jid + "/cancel/")
    assert r.status_code == 200 and r.json()["status"] == "cancelled"
    assert remaining(user) == 20
    assert auth.post(URL + jid + "/cancel/").status_code == 409


def test_regenerate_writes_new_version_keeps_old(auth):
    jid = auth.post(URL, payload(), format="json").json()["id"]
    doc_id = auth.get(URL + jid + "/").json()["document_id"]
    r = auth.post(f"/api/v1/documents/{doc_id}/regenerate/", {"mode": "longer"}, format="json")
    assert r.status_code == 202, r.content
    assert auth.get(URL + r.json()["id"] + "/").json()["status"] == "completed"
    d = Document.objects.get(id=doc_id)
    assert d.current_version == 2
    assert d.versions.get(number=1).content["content"][1]["content"][0]["text"] == "Бөлчөктөр full"
    assert d.content["content"][1]["content"][0]["text"] == "Бөлчөктөр longer"


def test_regenerate_section_replaces_only_that_section(auth):
    jid = auth.post(URL, payload(), format="json").json()["id"]
    doc_id = auth.get(URL + jid + "/").json()["document_id"]
    d = Document.objects.get(id=doc_id)
    content = d.content
    content["content"][3]["content"][0]["text"] = "edited by teacher"
    auth.patch(f"/api/v1/documents/{doc_id}/", {"content": content}, format="json")
    auth.post(f"/api/v1/documents/{doc_id}/regenerate/", {"section": "one", "mode": "shorter"}, format="json")
    d.refresh_from_db()
    assert d.content["content"][1]["content"][0]["text"] == "Бөлчөктөр shorter"
    assert d.content["content"][3]["content"][0]["text"] == "edited by teacher"


def test_regenerate_translate_switches_language(auth):
    jid = auth.post(URL, payload(), format="json").json()["id"]
    doc_id = auth.get(URL + jid + "/").json()["document_id"]
    auth.post(f"/api/v1/documents/{doc_id}/regenerate/", {"mode": "translate"}, format="json")
    d = Document.objects.get(id=doc_id)
    assert d.language == "ru"
    assert d.content["content"][1]["content"][0]["text"] == "БӨЛЧӨКТӨР translate"


def test_other_user_job_404(auth, make_user, api):
    jid = auth.post(URL, payload(), format="json").json()["id"]
    other = make_user(email="o@example.com")
    api.force_authenticate(other)
    assert api.get(URL + jid + "/").status_code == 404


def test_regenerate_other_user_document_404(auth, make_user, api):
    jid = auth.post(URL, payload(), format="json").json()["id"]
    doc_id = auth.get(URL + jid + "/").json()["document_id"]
    api.force_authenticate(make_user(email="o@example.com"))
    assert api.post(f"/api/v1/documents/{doc_id}/regenerate/", {}, format="json").status_code == 404


def test_history_lists_own_jobs(auth):
    auth.post(URL, payload(), format="json")
    r = auth.get(URL)
    assert r.json()["count"] == 1


def test_generators_list_exposes_fields_schema(auth):
    r = auth.get("/api/v1/generators/")
    assert r.status_code == 200
    echo = next(g for g in r.json() if g["code"] == "echo")
    fields = {f["name"]: f for f in echo["fields_schema"]}
    assert fields["topic"]["type"] == "string" and fields["topic"]["required"] is True
    assert fields["count"]["type"] == "integer" and fields["count"]["min"] == 1 and fields["count"]["max"] == 5
    assert fields["level"]["type"] == "choice" and fields["level"]["choices"] == ["a", "b"]


def test_failure_while_saving_result_marks_failed_and_refunds(auth, user):
    from unittest import mock

    with mock.patch("generators.tasks.create_document", side_effect=RuntimeError("db down")):
        r = auth.post(URL, payload(), format="json")
    job = GenerationJob.objects.get(id=r.json()["id"])
    assert job.status == "failed" and job.error_code == "internal_error"
    assert remaining(user) == 20

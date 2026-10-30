import hashlib
import hmac
import json
import uuid
from datetime import timedelta

import pytest
from django.utils import timezone
from freezegun import freeze_time
from rest_framework.test import APIClient

from billing.models import Plan, Subscription
from billing.services import get_subscription, remaining
from courses.models import CourseAccess
from payments.models import Payment, PaymentEvent

pytestmark = pytest.mark.django_db
SECRET = "test-demo-secret"


@pytest.fixture(autouse=True)
def demo_secret(settings):
    settings.PAYMENT_DEMO_SECRET = SECRET
    settings.PAYMENT_DEMO_ENABLED = True


def webhook(payload: dict, secret=SECRET):
    body = json.dumps(payload).encode()
    sig = hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
    return APIClient().post("/api/v1/payments/webhook/demo/", body, content_type="application/json", HTTP_X_SIGNATURE=sig)


def checkout(client, **body):
    r = client.post("/api/v1/payments/checkout/", body, format="json")
    assert r.status_code == 201, r.content
    return r.json()


def test_checkout_creates_pending_payment(auth, user):
    data = checkout(auth, purpose="plan_month", plan_code="pro")
    p = Payment.objects.get(id=data["payment_id"])
    assert p.status == "pending" and p.amount_som == 490 and p.user == user
    assert data["checkout_url"] == f"/pay/demo/{p.id}"


def test_checkout_rejects_free_plan_and_unknown(auth):
    assert auth.post("/api/v1/payments/checkout/", {"purpose": "plan_month", "plan_code": "free"}, format="json").status_code == 400
    assert auth.post("/api/v1/payments/checkout/", {"purpose": "plan_month", "plan_code": "nope"}, format="json").status_code == 400


def test_redirect_alone_does_not_activate(auth, user):
    data = checkout(auth, purpose="plan_month", plan_code="pro")
    assert auth.get(f"/api/v1/payments/{data['payment_id']}/").json()["status"] == "pending"
    assert get_subscription(user).plan.code == "free"


def test_webhook_success_activates_plan_for_30_days(auth, user):
    pid = checkout(auth, purpose="plan_month", plan_code="pro")["payment_id"]
    r = webhook({"event_id": "e1", "payment_id": pid, "status": "succeeded"})
    assert r.status_code == 200
    sub = get_subscription(user)
    assert sub.plan.code == "pro"
    assert abs((sub.ends_at - timezone.now()) - timedelta(days=30)) < timedelta(minutes=1)
    assert remaining(user) == 300
    assert Payment.objects.get(id=pid).status == "succeeded"


def test_yearly_plan_365_days(auth, user):
    pid = checkout(auth, purpose="plan_year", plan_code="pro")["payment_id"]
    assert Payment.objects.get(id=pid).amount_som == Plan.objects.get(code="pro").price_year_som
    webhook({"event_id": "e2", "payment_id": pid, "status": "succeeded"})
    sub = get_subscription(user)
    assert abs((sub.ends_at - timezone.now()) - timedelta(days=365)) < timedelta(minutes=1)


def test_bad_signature_rejected(auth, user):
    pid = checkout(auth, purpose="plan_month", plan_code="pro")["payment_id"]
    r = webhook({"event_id": "e3", "payment_id": pid, "status": "succeeded"}, secret="wrong")
    assert r.status_code == 400
    assert get_subscription(user).plan.code == "free"
    assert PaymentEvent.objects.count() == 0


def test_replayed_event_is_ignored(auth, user):
    pid = checkout(auth, purpose="plan_month", plan_code="pro")["payment_id"]
    webhook({"event_id": "e4", "payment_id": pid, "status": "succeeded"})
    first_end = get_subscription(user).ends_at
    r = webhook({"event_id": "e4", "payment_id": pid, "status": "succeeded"})
    assert r.status_code == 200
    assert get_subscription(user).ends_at == first_end
    assert PaymentEvent.objects.filter(event_id="e4").count() == 1


def test_second_success_event_for_same_payment_does_not_extend(auth, user):
    pid = checkout(auth, purpose="plan_month", plan_code="pro")["payment_id"]
    webhook({"event_id": "e5", "payment_id": pid, "status": "succeeded"})
    end = get_subscription(user).ends_at
    webhook({"event_id": "e6", "payment_id": pid, "status": "succeeded"})
    assert get_subscription(user).ends_at == end


def test_failed_payment_does_not_activate(auth, user):
    pid = checkout(auth, purpose="plan_month", plan_code="pro")["payment_id"]
    webhook({"event_id": "e7", "payment_id": pid, "status": "failed"})
    assert Payment.objects.get(id=pid).status == "failed"
    assert get_subscription(user).plan.code == "free"


def test_course_payment_grants_access(auth, user):
    pid = checkout(auth, purpose="course", course_slug="neural-networks")["payment_id"]
    assert Payment.objects.get(id=pid).amount_som == 990
    webhook({"event_id": "e8", "payment_id": pid, "status": "succeeded"})
    assert CourseAccess.objects.filter(user=user, course__slug="neural-networks", source="payment").exists()
    assert auth.post("/api/v1/courses/neural-networks/enroll/").status_code == 201


def test_course_checkout_free_course_400(auth):
    assert auth.post("/api/v1/payments/checkout/", {"purpose": "course", "course_slug": "languages"}, format="json").status_code == 400


def test_expired_subscription_falls_back_to_free(auth, user):
    pid = checkout(auth, purpose="plan_month", plan_code="pro")["payment_id"]
    webhook({"event_id": "e9", "payment_id": pid, "status": "succeeded"})
    with freeze_time(timezone.now() + timedelta(days=31)):
        assert get_subscription(user).plan.code == "free"
        assert remaining(user) == 20


def test_simulate_sends_signed_webhook(auth, user):
    pid = checkout(auth, purpose="plan_month", plan_code="pro")["payment_id"]
    r = auth.post(f"/api/v1/payments/demo/{pid}/simulate/", {"result": "success"}, format="json")
    assert r.status_code == 200 and r.json()["status"] == "succeeded"
    assert get_subscription(user).plan.code == "pro"


def test_simulate_disabled_404(auth, settings):
    settings.PAYMENT_DEMO_ENABLED = False
    pid = checkout(auth, purpose="plan_month", plan_code="pro")["payment_id"]
    assert auth.post(f"/api/v1/payments/demo/{pid}/simulate/", {"result": "success"}, format="json").status_code == 404


def test_payment_of_other_user_404(auth, make_user):
    pid = checkout(auth, purpose="plan_month", plan_code="pro")["payment_id"]
    other = APIClient()
    other.force_authenticate(make_user(email="o@example.com"))
    assert other.get(f"/api/v1/payments/{pid}/").status_code == 404
    assert other.post(f"/api/v1/payments/demo/{pid}/simulate/", {"result": "success"}, format="json").status_code == 404


def test_history(auth):
    checkout(auth, purpose="plan_month", plan_code="pro")
    assert len(auth.get("/api/v1/payments/").json()) == 1


def test_input_size_limit_by_plan(auth):
    Plan.objects.filter(code="free").update(max_input_chars=100)
    r = auth.post("/api/v1/generation-jobs/", {"generator_type": "summary", "language": "ru",
                                              "parameters": {"source_text": "Слово. " * 50, "mode": "brief"}}, format="json")
    assert r.status_code == 400 and "source_text" in json.dumps(r.json())


def test_export_limit_by_plan(auth, user):
    from documents.services import create_document

    Plan.objects.filter(code="free").update(exports_per_month=2)
    d = create_document(user, "custom", "Д", "ky", {"type": "doc", "content": []})
    assert auth.get(f"/api/v1/documents/{d.id}/export/?format=docx").status_code == 200
    assert auth.get(f"/api/v1/documents/{d.id}/export/?format=pdf").status_code == 200
    r = auth.get(f"/api/v1/documents/{d.id}/export/?format=docx")
    assert r.status_code == 402 and r.json()["code"] == "export_limit"

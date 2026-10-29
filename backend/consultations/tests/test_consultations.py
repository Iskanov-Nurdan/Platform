import pytest

from notifications.models import Notification

pytestmark = pytest.mark.django_db

Q = {"category": "fakes", "subject": "Жасалма жаңылык", "body": "Бул видео чынбы? Кантип текшерем?"}


@pytest.fixture
def staff(make_user):
    return make_user(email="methodist@example.com", roles=("registered", "methodist"))


@pytest.fixture
def other():
    # a separate client: `auth` wraps the shared `api` client
    from rest_framework.test import APIClient

    return APIClient()


def test_create_and_list_own(auth):
    r = auth.post("/api/v1/consultations/", Q, format="json")
    assert r.status_code == 201 and r.json()["status"] == "new"
    assert len(auth.get("/api/v1/consultations/").json()) == 1
    detail = auth.get(f"/api/v1/consultations/{r.json()['id']}/").json()
    assert detail["messages"][0]["body"] == Q["body"]


def test_user_sees_only_own_consultations(auth, make_user, other):
    cid = auth.post("/api/v1/consultations/", Q, format="json").json()["id"]
    other.force_authenticate(make_user(email="o@example.com"))
    assert other.get("/api/v1/consultations/").json() == []
    assert other.get(f"/api/v1/consultations/{cid}/").status_code == 404


def test_staff_reply_sets_answered_and_notifies(auth, user, staff, other):
    cid = auth.post("/api/v1/consultations/", Q, format="json").json()["id"]
    other.force_authenticate(staff)
    assert len(other.get("/api/v1/consultations/").json()) == 1  # staff queue
    r = other.post(f"/api/v1/consultations/{cid}/messages/", {"body": "Булакты текшериңиз."}, format="json")
    assert r.status_code == 201
    detail = auth.get(f"/api/v1/consultations/{cid}/").json()
    assert detail["status"] == "answered" and detail["messages"][-1]["is_staff"] is True
    assert Notification.objects.filter(user=user, kind="consultation_answered").exists()


def test_user_follow_up_reopens(auth, staff, other):
    cid = auth.post("/api/v1/consultations/", Q, format="json").json()["id"]
    other.force_authenticate(staff)
    other.post(f"/api/v1/consultations/{cid}/messages/", {"body": "Жооп"}, format="json")
    auth.post(f"/api/v1/consultations/{cid}/messages/", {"body": "Дагы суроо"}, format="json")
    assert auth.get(f"/api/v1/consultations/{cid}/").json()["status"] == "in_progress"


def test_user_cannot_change_status_403(auth, staff, other):
    cid = auth.post("/api/v1/consultations/", Q, format="json").json()["id"]
    assert auth.post(f"/api/v1/consultations/{cid}/status/", {"status": "closed"}, format="json").status_code == 403
    other.force_authenticate(staff)
    assert other.post(f"/api/v1/consultations/{cid}/status/", {"status": "closed"}, format="json").status_code == 200


def test_closed_consultation_rejects_messages(auth, staff, other):
    cid = auth.post("/api/v1/consultations/", Q, format="json").json()["id"]
    other.force_authenticate(staff)
    other.post(f"/api/v1/consultations/{cid}/status/", {"status": "closed"}, format="json")
    assert auth.post(f"/api/v1/consultations/{cid}/messages/", {"body": "x"}, format="json").status_code == 409


def test_materials_public(other):
    r = other.get("/api/v1/media-literacy/")
    assert r.status_code == 200 and len(r.json()) == 5
    assert all(m["title_ky"] and m["body_ru"] for m in r.json())

import pytest

from notifications.models import Notification
from notifications.services import notify

pytestmark = pytest.mark.django_db


def test_generation_completion_notifies_owner(auth, user):
    auth.post("/api/v1/generation-jobs/", {"generator_type": "echo", "language": "ky", "parameters": {"topic": "Бөлчөктөр"}}, format="json")
    n = Notification.objects.get(user=user)
    assert n.kind == "generation_completed" and n.link.startswith("/app/documents/")


def test_generation_failure_notifies_owner(auth, user):
    auth.post("/api/v1/generation-jobs/", {"generator_type": "echo", "language": "ky", "parameters": {"topic": "__fail__"}}, format="json")
    assert Notification.objects.get(user=user).kind == "generation_failed"


def test_mark_read_and_unread_count(auth, user):
    a = notify(user, "info", "A")
    notify(user, "info", "B")
    r = auth.get("/api/v1/notifications/")
    assert r.json()["unread_count"] == 2 and len(r.json()["results"]) == 2
    auth.post(f"/api/v1/notifications/{a.id}/read/")
    assert auth.get("/api/v1/notifications/").json()["unread_count"] == 1
    auth.post("/api/v1/notifications/read-all/")
    assert auth.get("/api/v1/notifications/").json()["unread_count"] == 0


def test_cannot_read_others_notifications(auth, make_user):
    other = make_user(email="o@example.com")
    n = notify(other, "info", "secret")
    assert auth.post(f"/api/v1/notifications/{n.id}/read/").status_code == 404
    assert auth.get("/api/v1/notifications/").json()["results"] == []

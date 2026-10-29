import pytest

from generators.tests.helpers import generate, post

pytestmark = pytest.mark.django_db


def test_summary_requires_admin_403(auth):
    assert auth.get("/api/v1/analytics/summary/").status_code == 403


def test_summary_anonymous_401(api):
    assert api.get("/api/v1/analytics/summary/").status_code == 401


def test_summary_counts(auth, make_user, api):
    generate(auth, "lesson_plan", {"subject": "Математика", "grade": "5", "topic": "Бөлчөктөр", "model": "5e"})
    post(auth, "lesson_plan", {"subject": "Математика", "grade": "5", "topic": "__fail__", "model": "5e"})
    admin = make_user(email="admin@example.com", roles=("registered", "admin"))
    api.force_authenticate(admin)
    r = api.get("/api/v1/analytics/summary/")
    assert r.status_code == 200
    b = r.json()
    assert b["users_total"] == 2 and b["users_new_7d"] == 2
    assert b["jobs_total"] == 2 and b["jobs_completed"] == 1 and b["jobs_failed"] == 1
    assert b["success_rate"] == 0.5
    assert b["by_generator"] == {"lesson_plan": 2}
    assert b["documents_total"] == 1
    assert b["avg_generation_seconds"] is not None

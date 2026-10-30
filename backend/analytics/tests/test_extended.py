from datetime import timedelta

import pytest
from django.utils import timezone
from freezegun import freeze_time
from rest_framework.test import APIClient

from audit.services import log_action
from documents.models import Feedback
from documents.services import create_document

pytestmark = pytest.mark.django_db


@pytest.fixture
def admin_client(make_user):
    c = APIClient()
    c.force_authenticate(make_user(email="admin@example.com", roles=("registered", "admin")))
    return c


def test_feedback_one_per_user_updatable(auth, user):
    d = create_document(user, "custom", "Д", "ky", {"type": "doc", "content": []})
    assert auth.post(f"/api/v1/documents/{d.id}/feedback/", {"rating": 4}, format="json").status_code == 201
    assert auth.post(f"/api/v1/documents/{d.id}/feedback/", {"rating": 5, "comment": "Жакшы"}, format="json").status_code == 200
    assert Feedback.objects.get(document=d).rating == 5
    assert auth.post(f"/api/v1/documents/{d.id}/feedback/", {"rating": 9}, format="json").status_code == 400


def test_feedback_other_users_document_404(auth, make_user):
    other = make_user(email="o@example.com")
    d = create_document(other, "custom", "Д", "ky", {"type": "doc", "content": []})
    assert auth.post(f"/api/v1/documents/{d.id}/feedback/", {"rating": 4}, format="json").status_code == 404


def test_retention_and_active_users(admin_client, make_user):
    now = timezone.now()
    a = make_user(email="a@example.com")
    b = make_user(email="b@example.com")
    for days in (1, 10):  # a active in two different weeks
        with freeze_time(now - timedelta(days=days)):
            log_action(a, "auth.login")
    with freeze_time(now - timedelta(days=2)):
        log_action(b, "auth.login")
    body = admin_client.get("/api/v1/analytics/summary/").json()
    assert body["active_users_7d"] == 2
    assert body["active_users_30d"] == 2
    assert body["retention_2w"] == 0.5


def test_conversion_and_completion(admin_client, auth, user):
    from courses.models import Course, Enrollment, LessonProgress, Lesson
    from payments.models import Payment

    Payment.objects.create(user=user, purpose="plan_month", amount_som=490, status="succeeded")
    course = Course.objects.get(slug="languages")
    e = Enrollment.objects.create(course=course, user=user)
    for lesson in Lesson.objects.filter(module__course=course):
        LessonProgress.objects.create(enrollment=e, lesson=lesson)
    d = create_document(user, "custom", "Д", "ky", {"type": "doc", "content": []})
    Feedback.objects.create(document=d, user=user, rating=4)
    body = admin_client.get("/api/v1/analytics/summary/").json()
    assert body["payment_conversion"] == 0.5  # 1 paying of 2 users (teacher + admin)
    assert body["course_completion_rate"] == 1.0
    assert body["avg_rating"] == 4.0


def test_timeseries_fills_missing_days_with_zero(admin_client, make_user):
    make_user(email="x@example.com")
    r = admin_client.get("/api/v1/analytics/timeseries/?metric=registrations&days=7")
    data = r.json()
    assert len(data) == 7 and all(set(p) == {"date", "value"} for p in data)
    assert data[-1]["value"] == 2  # admin + x registered today
    assert sum(p["value"] for p in data[:-1]) == 0


def test_timeseries_bad_metric_400(admin_client):
    assert admin_client.get("/api/v1/analytics/timeseries/?metric=nope").status_code == 400


def test_timeseries_requires_admin(auth):
    assert auth.get("/api/v1/analytics/timeseries/?metric=registrations").status_code == 403

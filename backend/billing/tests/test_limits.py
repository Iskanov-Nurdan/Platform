import uuid
from datetime import datetime, timezone

import pytest
from freezegun import freeze_time

from billing.models import Plan, Subscription
from billing.services import GeneratorNotInPlan, LimitExceeded, charge, refund, remaining

pytestmark = pytest.mark.django_db


def test_new_user_has_free_plan_with_20(user):
    assert user.subscription.plan.code == "free"
    assert remaining(user) == 20


def test_charge_decrements_remaining(user):
    charge(user, uuid.uuid4(), "lesson_plan")
    assert remaining(user) == 19


def test_charge_same_job_twice_counts_once(user):
    job = uuid.uuid4()
    charge(user, job, "lesson_plan")
    charge(user, job, "lesson_plan")
    assert remaining(user) == 19


def test_limit_exceeded_raises(user):
    Plan.objects.filter(code="free").update(monthly_generations=2)
    charge(user, uuid.uuid4(), "ktp")
    charge(user, uuid.uuid4(), "ktp")
    with pytest.raises(LimitExceeded):
        charge(user, uuid.uuid4(), "ktp")
    assert remaining(user) == 0


def test_refund_restores_and_is_idempotent(user):
    job = uuid.uuid4()
    charge(user, job, "ktp")
    refund(user, job)
    refund(user, job)
    assert remaining(user) == 20


def test_refund_without_charge_does_nothing(user):
    refund(user, uuid.uuid4())
    assert remaining(user) == 20


def test_usage_resets_next_month(user):
    with freeze_time("2026-10-15"):
        charge(user, uuid.uuid4(), "ktp")
        assert remaining(user) == 19
    with freeze_time("2026-11-01 10:00"):
        assert remaining(user) == 20


def test_generator_not_in_plan_raises(user):
    Plan.objects.filter(code="free").update(allowed_generators=["lesson_plan"])
    with pytest.raises(GeneratorNotInPlan):
        charge(user, uuid.uuid4(), "presentation")


def test_subscription_me_endpoint(auth):
    r = auth.get("/api/v1/subscriptions/me/")
    assert r.status_code == 200
    body = r.json()
    assert body["plan"]["code"] == "free"
    assert body["used"] == 0 and body["remaining"] == 20
    assert body["plan"]["monthly_generations"] == 20


def test_plans_public(api):
    r = api.get("/api/v1/plans/")
    assert r.status_code == 200
    assert [p["code"] for p in r.json()] == ["free", "pro", "school"]

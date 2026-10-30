from datetime import timedelta

import pytest
from django.core.management import call_command
from django.utils import timezone
from freezegun import freeze_time
from rest_framework.test import APIClient

from accounts.models import User
from audit.models import AuditLog
from documents.models import Document
from documents.services import create_document
from notifications.services import notify
from payments.models import Payment

pytestmark = pytest.mark.django_db


def test_export_my_data(auth, user):
    create_document(user, "custom", "Менин документим", "ky", {"type": "doc", "content": []})
    r = auth.get("/api/v1/users/me/export/")
    assert r.status_code == 200
    assert r["Content-Disposition"].startswith("attachment")
    data = r.json()
    assert data["user"]["email"] == user.email
    assert [d["title"] for d in data["documents"]] == ["Менин документим"]
    assert {"generation_jobs", "payments", "test_attempts", "enrollments", "consultations"} <= set(data)


def test_delete_account_requires_password(auth, user):
    r = auth.delete("/api/v1/users/me/", {"password": "wrong"}, format="json")
    assert r.status_code == 400
    assert User.objects.filter(pk=user.pk).exists()


def test_delete_account_removes_personal_data_keeps_anonymized_payments(auth, user):
    create_document(user, "custom", "Д", "ky", {"type": "doc", "content": []})
    Payment.objects.create(user=user, purpose="plan_month", amount_som=490, status="succeeded")
    uid = user.pk
    r = auth.delete("/api/v1/users/me/", {"password": "Str0ng-pass!"}, format="json")
    assert r.status_code == 204
    assert not User.objects.filter(pk=uid).exists()
    assert not Document.objects.filter(owner_id=uid).exists()
    p = Payment.objects.get()
    assert p.user is None and p.amount_som == 490  # accounting record stays, anonymized
    entry = AuditLog.objects.get(action="account.delete")
    assert entry.actor is None and entry.meta == {}  # no email kept in the log


def test_org_owner_with_members_cannot_delete(auth, user, make_user):
    from organizations.models import Membership, Organization

    org = Organization.objects.create(name="O")
    Membership.objects.create(org=org, user=user, role="owner")
    Membership.objects.create(org=org, user=make_user(email="m@example.com"), role="member")
    assert auth.delete("/api/v1/users/me/", {"password": "Str0ng-pass!"}, format="json").status_code == 400


def test_purge_data_applies_retention(user):
    d = create_document(user, "custom", "Ескиси", "ky", {"type": "doc", "content": []})
    Document.objects.filter(pk=d.pk).update(is_deleted=True, updated_at=timezone.now() - timedelta(days=31))
    fresh = create_document(user, "custom", "Жаңы", "ky", {"type": "doc", "content": []})
    Document.objects.filter(pk=fresh.pk).update(is_deleted=True)
    with freeze_time(timezone.now() - timedelta(days=200)):
        notify(user, "info", "old")
        AuditLog.objects.create(action="auth.login", actor=user)
    notify(user, "info", "new")
    call_command("purge_data")
    assert not Document.objects.filter(pk=d.pk).exists()
    assert Document.objects.filter(pk=fresh.pk).exists()
    assert user.notifications.count() == 1
    assert AuditLog.objects.filter(action="auth.login").count() == 0  # audit kept 180 days


def test_register_requires_policy_consent(api):
    body = {"email": "a@example.com", "password": "Str0ng-pass!", "full_name": "A", "language": "ky"}
    assert api.post("/api/v1/auth/register/", body, format="json").status_code == 400
    r = api.post("/api/v1/auth/register/", {**body, "accept_policy": True}, format="json")
    assert r.status_code == 201
    assert User.objects.get(email="a@example.com").profile.policy_accepted_at is not None


def test_policy_endpoint_public():
    r = APIClient().get("/api/v1/privacy-policy/")
    assert r.status_code == 200 and r.json()["version"] and r.json()["ky"] and r.json()["ru"]

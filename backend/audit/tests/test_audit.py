import pytest

from audit.models import AuditLog
from audit.services import log_action

pytestmark = pytest.mark.django_db


def test_register_and_login_are_audited(api):
    api.post(
        "/api/v1/auth/register/",
        {"email": "z@example.com", "password": "Str0ng-pass!", "full_name": "Z", "language": "ru", "accept_policy": True},
        format="json",
    )
    api.post("/api/v1/auth/login/", {"email": "z@example.com", "password": "Str0ng-pass!"}, format="json")
    assert AuditLog.objects.filter(action="auth.register").count() == 1
    assert AuditLog.objects.filter(action="auth.login").count() == 1


def test_log_action_records_target(user):
    entry = log_action(user, "document.delete", target=user, meta={"x": 1})
    assert entry.target_type == "accounts.user"
    assert entry.target_id == str(user.pk)
    assert entry.meta == {"x": 1}

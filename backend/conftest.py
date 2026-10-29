import pytest
from rest_framework.test import APIClient


@pytest.fixture
def api():
    return APIClient()


@pytest.fixture
def make_user(db):
    from accounts.models import User

    def _make(email="t@example.com", password="Str0ng-pass!", roles=("registered", "teacher"), **kw):
        return User.objects.create_user(email=email, password=password, roles=roles, **kw)

    return _make


@pytest.fixture
def user(make_user):
    return make_user()


@pytest.fixture
def auth(api, user):
    api.force_authenticate(user)
    return api

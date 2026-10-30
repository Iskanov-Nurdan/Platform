import re

import pytest
from django.core import mail

pytestmark = pytest.mark.django_db

REG = {"email": "aibek@example.com", "password": "Str0ng-pass!", "full_name": "Айбек Ыйманов", "language": "ky", "accept_policy": True}


def test_register_returns_tokens_and_teacher_role(api):
    r = api.post("/api/v1/auth/register/", REG, format="json")
    assert r.status_code == 201, r.content
    body = r.json()
    assert body["access"] and body["refresh"]
    assert set(body["user"]["roles"]) >= {"registered", "teacher"}
    assert body["user"]["profile"]["language"] == "ky"
    assert body["user"]["profile"]["full_name"] == "Айбек Ыйманов"


def test_login_wrong_password_401(api, make_user):
    make_user(email="a@example.com")
    r = api.post("/api/v1/auth/login/", {"email": "a@example.com", "password": "nope"}, format="json")
    assert r.status_code == 401


def test_login_ok_returns_tokens(api, make_user):
    make_user(email="a@example.com")
    r = api.post("/api/v1/auth/login/", {"email": "a@example.com", "password": "Str0ng-pass!"}, format="json")
    assert r.status_code == 200 and "access" in r.json()


def test_duplicate_email_400(api, make_user):
    make_user(email="aibek@example.com")
    r = api.post("/api/v1/auth/register/", REG, format="json")
    assert r.status_code == 400


def test_duplicate_email_case_insensitive_400(api, make_user):
    make_user(email="aibek@example.com")
    r = api.post("/api/v1/auth/register/", {**REG, "email": "AIBEK@example.com"}, format="json")
    assert r.status_code == 400


def test_weak_password_400(api):
    r = api.post("/api/v1/auth/register/", {**REG, "password": "12345678"}, format="json")
    assert r.status_code == 400
    assert "password" in r.json()


def test_password_reset_flow(api, make_user):
    make_user(email="a@example.com")
    r = api.post("/api/v1/auth/password-reset/", {"email": "a@example.com"}, format="json")
    assert r.status_code == 204
    assert len(mail.outbox) == 1
    m = re.search(r"uid=([\w-]+)&token=([\w-]+)", mail.outbox[0].body)
    uid, token = m.group(1), m.group(2)
    r = api.post(
        "/api/v1/auth/password-reset/confirm/",
        {"uid": uid, "token": token, "password": "N3w-Strong-pass"},
        format="json",
    )
    assert r.status_code == 204, r.content
    r = api.post("/api/v1/auth/login/", {"email": "a@example.com", "password": "N3w-Strong-pass"}, format="json")
    assert r.status_code == 200


def test_password_reset_bad_token_400(api, make_user):
    make_user(email="a@example.com")
    r = api.post(
        "/api/v1/auth/password-reset/confirm/",
        {"uid": "xx", "token": "bad", "password": "N3w-Strong-pass"},
        format="json",
    )
    assert r.status_code == 400


def test_password_reset_unknown_email_still_204(api):
    r = api.post("/api/v1/auth/password-reset/", {"email": "ghost@example.com"}, format="json")
    assert r.status_code == 204
    assert len(mail.outbox) == 0


def test_me_patch_language(auth):
    r = auth.patch("/api/v1/users/me/", {"profile": {"language": "ru", "school": "Школа №5"}}, format="json")
    assert r.status_code == 200, r.content
    assert r.json()["profile"]["language"] == "ru"
    assert auth.get("/api/v1/users/me/").json()["profile"]["school"] == "Школа №5"


def test_me_requires_auth(api):
    assert api.get("/api/v1/users/me/").status_code == 401


def test_change_password(auth):
    r = auth.post(
        "/api/v1/users/me/password/",
        {"old_password": "Str0ng-pass!", "new_password": "An0ther-pass!"},
        format="json",
    )
    assert r.status_code == 204
    r = auth.post(
        "/api/v1/users/me/password/", {"old_password": "wrong", "new_password": "An0ther-pass!"}, format="json"
    )
    assert r.status_code == 400


def test_has_role(make_user):
    u = make_user(roles=("teacher",))
    assert u.has_role("teacher") and not u.has_role("admin")

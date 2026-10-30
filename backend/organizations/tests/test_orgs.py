import uuid

import pytest
from rest_framework.test import APIClient

from billing.models import Plan
from billing.services import charge, remaining
from courses.models import Course
from documents.services import create_document
from organizations.models import Membership, Organization

pytestmark = pytest.mark.django_db


def client_for(user):
    c = APIClient()
    c.force_authenticate(user)
    return c


@pytest.fixture
def org(auth):
    r = auth.post("/api/v1/organizations/", {"name": "№5 мектеп"}, format="json")
    assert r.status_code == 201, r.content
    return r.json()


def invite_and_join(auth, org, member):
    code = auth.post(f"/api/v1/organizations/{org['id']}/invites/", {"email": member.email}, format="json").json()["code"]
    return client_for(member).post(f"/api/v1/invites/{code}/accept/")


def test_creator_is_owner_and_new_org_has_no_paid_plan(org, user):
    m = Membership.objects.get(user=user)
    assert m.role == "owner"
    assert Organization.objects.get(id=org["id"]).plan is None
    assert remaining(user) == 20  # creating an org grants nothing until the School plan is assigned


def test_invite_and_accept_joins_org(auth, org, make_user):
    member = make_user(email="m@example.com")
    assert invite_and_join(auth, org, member).status_code == 200
    emails = [x["email"] for x in auth.get(f"/api/v1/organizations/{org['id']}/members/").json()]
    assert set(emails) == {"t@example.com", "m@example.com"}


def test_invite_for_other_email_cannot_be_used(auth, org, make_user):
    code = auth.post(f"/api/v1/organizations/{org['id']}/invites/", {"email": "someone@example.com"}, format="json").json()["code"]
    intruder = make_user(email="intruder@example.com")
    assert client_for(intruder).post(f"/api/v1/invites/{code}/accept/").status_code == 403


def test_seats_limit(auth, org, make_user):
    Organization.objects.filter(id=org["id"]).update(seats=2)
    invite_and_join(auth, org, make_user(email="a@example.com"))
    r = auth.post(f"/api/v1/organizations/{org['id']}/invites/", {"email": "b@example.com"}, format="json")
    assert r.status_code == 400


def test_member_limit_comes_from_org_plan(auth, org, make_user):
    Organization.objects.filter(id=org["id"]).update(plan=Plan.objects.get(code="school"))
    member = make_user(email="m@example.com")
    invite_and_join(auth, org, member)
    assert remaining(member) == Plan.objects.get(code="school").monthly_generations
    charge(member, uuid.uuid4(), "lesson_plan")
    # pool is shared across the organization
    assert remaining(Membership.objects.get(role="owner").user) == Plan.objects.get(code="school").monthly_generations - 1


def test_org_admin_cannot_read_member_document(auth, org, make_user):
    member = make_user(email="m@example.com")
    invite_and_join(auth, org, member)
    d = create_document(member, "custom", "Жеке", "ky", {"type": "doc", "content": []})
    assert auth.get(f"/api/v1/documents/{d.id}/").status_code == 404
    assert auth.get(f"/api/v1/documents/{d.id}/export/?format=docx").status_code == 404


def test_usage_is_aggregates_only(auth, org, make_user):
    Organization.objects.filter(id=org["id"]).update(plan=Plan.objects.get(code="school"))
    member = make_user(email="m@example.com")
    invite_and_join(auth, org, member)
    charge(member, uuid.uuid4(), "lesson_plan")
    r = auth.get(f"/api/v1/organizations/{org['id']}/usage/")
    assert r.status_code == 200
    body = r.json()
    row = next(x for x in body["members"] if x["email"] == "m@example.com")
    assert row["generations"] == 1 and row["by_type"] == {"lesson_plan": 1}
    assert "documents" not in str(body).lower() or "title" not in str(body)
    assert body["used"] == 1 and body["limit"] == Plan.objects.get(code="school").monthly_generations


def test_non_member_403(org, make_user):
    stranger = client_for(make_user(email="s@example.com"))
    assert stranger.get(f"/api/v1/organizations/{org['id']}/members/").status_code == 403
    assert stranger.get(f"/api/v1/organizations/{org['id']}/usage/").status_code == 403


def test_member_cannot_invite(auth, org, make_user):
    member = make_user(email="m@example.com")
    invite_and_join(auth, org, member)
    assert client_for(member).post(f"/api/v1/organizations/{org['id']}/invites/", {"email": "x@example.com"}, format="json").status_code == 403


def test_remove_member_restores_personal_plan(auth, org, make_user):
    member = make_user(email="m@example.com")
    invite_and_join(auth, org, member)
    assert auth.delete(f"/api/v1/organizations/{org['id']}/members/{member.id}/").status_code == 204
    assert remaining(member) == 20


def test_corporate_course_for_members_only(auth, org, make_user):
    course = Course.objects.create(slug="corp-course", title_ky="К", title_ru="К", access="corporate", organization_id=org["id"])
    member = make_user(email="m@example.com")
    stranger = make_user(email="s@example.com")
    invite_and_join(auth, org, member)
    assert client_for(member).post("/api/v1/courses/corp-course/enroll/").status_code == 201
    assert client_for(stranger).post("/api/v1/courses/corp-course/enroll/").status_code == 403
    assert "corp-course" in {c["slug"] for c in client_for(member).get("/api/v1/courses/").json()}
    _ = course


def test_my_org(auth, org):
    r = auth.get("/api/v1/organizations/my/")
    assert r.json()["id"] == org["id"] and r.json()["role"] == "owner" and r.json()["seats"] >= 1


def test_org_pool_charge_locks_the_organization(auth, org, make_user):
    """Members charging concurrently must serialize on the organization row, not on their own subscriptions."""
    from unittest import mock

    from django.db.models.query import QuerySet

    Organization.objects.filter(id=org["id"]).update(plan=Plan.objects.get(code="school"))
    member = make_user(email="m@example.com")
    invite_and_join(auth, org, member)
    locked = []
    real = QuerySet.select_for_update

    def spy(self, *a, **kw):
        locked.append(self.model.__name__)
        return real(self, *a, **kw)

    with mock.patch.object(QuerySet, "select_for_update", spy):
        charge(member, uuid.uuid4(), "lesson_plan")
    assert "Organization" in locked

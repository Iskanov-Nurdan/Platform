import pytest
from rest_framework.test import APIClient

from documents.models import Document
from documents.services import create_document
from library.models import LibraryItem

pytestmark = pytest.mark.django_db
CONTENT = {"type": "doc", "content": [{"type": "paragraph", "content": [{"type": "text", "text": "Бөлчөктөр сабагы"}]}]}


def client_for(user):
    c = APIClient()
    c.force_authenticate(user)
    return c


@pytest.fixture
def methodist(make_user):
    return client_for(make_user(email="met@example.com", roles=("registered", "methodist")))


@pytest.fixture
def item(auth, user):
    d = create_document(user, "lesson_plan", "Бөлчөктөр", "ky", CONTENT)
    r = auth.post(f"/api/v1/documents/{d.id}/publish-to-library/", {"subject": "Математика", "grade": "5"}, format="json")
    assert r.status_code == 201, r.content
    return r.json()


def test_publish_creates_pending_snapshot(item, user):
    li = LibraryItem.objects.get(id=item["id"])
    assert li.status == "pending" and li.content == CONTENT and li.author == user and li.subject == "Математика"


def test_publish_other_users_document_404(auth, make_user):
    d = create_document(make_user(email="o@example.com"), "custom", "Д", "ky", CONTENT)
    assert auth.post(f"/api/v1/documents/{d.id}/publish-to-library/", {}, format="json").status_code == 404


def test_only_approved_listed(auth, item, methodist):
    assert auth.get("/api/v1/library/").json() == []
    methodist.post(f"/api/v1/library/{item['id']}/moderate/", {"status": "approved"}, format="json")
    data = auth.get("/api/v1/library/?subject=Математика").json()
    assert [x["id"] for x in data] == [item["id"]]
    assert auth.get("/api/v1/library/?grade=9").json() == []
    assert len(auth.get("/api/v1/library/?q=Бөлчөк").json()) == 1


def test_pending_item_detail_hidden_from_others(item, make_user):
    assert client_for(make_user(email="x@example.com")).get(f"/api/v1/library/{item['id']}/").status_code == 404


def test_copy_creates_own_document(item, methodist, make_user):
    methodist.post(f"/api/v1/library/{item['id']}/moderate/", {"status": "approved"}, format="json")
    other_user = make_user(email="x@example.com")
    r = client_for(other_user).post(f"/api/v1/library/{item['id']}/copy/")
    assert r.status_code == 201
    d = Document.objects.get(id=r.json()["id"])
    assert d.owner == other_user and d.content == CONTENT and d.doc_type == "lesson_plan"


def test_moderation_requires_role(auth, item):
    assert auth.get("/api/v1/library/moderation/").status_code == 403
    assert auth.post(f"/api/v1/library/{item['id']}/moderate/", {"status": "approved"}, format="json").status_code == 403


def test_moderation_queue_and_reject(item, methodist, user):
    from notifications.models import Notification

    assert [x["id"] for x in methodist.get("/api/v1/library/moderation/").json()] == [item["id"]]
    assert methodist.post(f"/api/v1/library/{item['id']}/moderate/", {"status": "rejected", "comment": "Толуктаңыз"}, format="json").status_code == 200
    assert LibraryItem.objects.get(id=item["id"]).status == "rejected"
    assert Notification.objects.filter(user=user, kind="library_moderated").exists()


def test_my_submissions(auth, item):
    assert [x["status"] for x in auth.get("/api/v1/library/mine/").json()] == ["pending"]

import pytest

from documents.models import Document, Folder
from documents.services import create_document

pytestmark = pytest.mark.django_db


def doc_content(text="Сабак"):
    return {"type": "doc", "content": [{"type": "paragraph", "content": [{"type": "text", "text": text}]}]}


def make_doc(owner, **kw):
    return create_document(owner, kw.pop("doc_type", "custom"), kw.pop("title", "Док"), "ky", kw.pop("content", doc_content()))


def test_create_document_creates_version_1(auth):
    r = auth.post("/api/v1/documents/", {"title": "Мой план", "doc_type": "custom", "language": "ky", "content": doc_content()}, format="json")
    assert r.status_code == 201, r.content
    body = r.json()
    assert body["current_version"] == 1
    versions = auth.get(f"/api/v1/documents/{body['id']}/versions/").json()
    assert [v["number"] for v in versions] == [1]


def test_patch_content_creates_version_2(auth, user):
    d = make_doc(user)
    r = auth.patch(f"/api/v1/documents/{d.id}/", {"content": doc_content("Жаңы")}, format="json")
    assert r.status_code == 200, r.content
    assert r.json()["current_version"] == 2
    assert d.versions.count() == 2


def test_patch_same_content_does_not_create_version(auth, user):
    d = make_doc(user)
    auth.patch(f"/api/v1/documents/{d.id}/", {"content": doc_content()}, format="json")
    assert d.versions.count() == 1


def test_patch_title_only_does_not_create_version(auth, user):
    d = make_doc(user)
    r = auth.patch(f"/api/v1/documents/{d.id}/", {"title": "Жаңы аталыш"}, format="json")
    assert r.json()["title"] == "Жаңы аталыш"
    assert d.versions.count() == 1


def test_restore_creates_new_version_with_old_content(auth, user):
    d = make_doc(user)
    auth.patch(f"/api/v1/documents/{d.id}/", {"content": doc_content("v2")}, format="json")
    r = auth.post(f"/api/v1/documents/{d.id}/versions/1/restore/")
    assert r.status_code == 200, r.content
    d.refresh_from_db()
    assert d.current_version == 3
    assert d.content == doc_content()
    assert d.versions.count() == 3


def test_version_detail(auth, user):
    d = make_doc(user)
    r = auth.get(f"/api/v1/documents/{d.id}/versions/1/")
    assert r.status_code == 200 and r.json()["content"] == doc_content()


def test_duplicate_copies_content_with_new_id(auth, user):
    d = make_doc(user, title="Асыл")
    r = auth.post(f"/api/v1/documents/{d.id}/duplicate/")
    assert r.status_code == 201
    body = r.json()
    assert body["id"] != str(d.id)
    assert body["content"] == d.content
    assert body["current_version"] == 1
    assert "Асыл" in body["title"]


def test_other_user_document_is_404(auth, make_user):
    other = make_user(email="other@example.com")
    d = make_doc(other)
    base = f"/api/v1/documents/{d.id}/"
    assert auth.get(base).status_code == 404
    assert auth.patch(base, {"title": "x"}, format="json").status_code == 404
    assert auth.delete(base).status_code == 404
    assert auth.get(base + "versions/").status_code == 404
    assert auth.post(base + "versions/1/restore/").status_code == 404
    assert auth.post(base + "duplicate/").status_code == 404


def test_soft_deleted_hidden_from_list(auth, user):
    d = make_doc(user)
    assert auth.delete(f"/api/v1/documents/{d.id}/").status_code == 204
    assert Document.objects.filter(id=d.id, is_deleted=True).exists()
    assert auth.get("/api/v1/documents/").json()["count"] == 0
    assert auth.get(f"/api/v1/documents/{d.id}/").status_code == 404


def test_list_filters(auth, user):
    make_doc(user, doc_type="ktp", title="КТП математика")
    make_doc(user, doc_type="lesson_plan", title="Бөлчөктөр")
    assert auth.get("/api/v1/documents/?doc_type=ktp").json()["count"] == 1
    assert auth.get("/api/v1/documents/?search=Бөлчөк").json()["count"] == 1


def test_folder_of_other_user_rejected_400(auth, user, make_user):
    other = make_user(email="other@example.com")
    f = Folder.objects.create(owner=other, name="чужая")
    d = make_doc(user)
    r = auth.patch(f"/api/v1/documents/{d.id}/", {"folder": str(f.id)}, format="json")
    assert r.status_code == 400


def test_folders_crud_and_filter(auth, user):
    r = auth.post("/api/v1/folders/", {"name": "7-класс"}, format="json")
    assert r.status_code == 201
    fid = r.json()["id"]
    d = make_doc(user)
    auth.patch(f"/api/v1/documents/{d.id}/", {"folder": fid}, format="json")
    assert auth.get(f"/api/v1/documents/?folder={fid}").json()["count"] == 1
    assert len(auth.get("/api/v1/folders/").json()) == 1


def test_invalid_content_shape_400(auth):
    r = auth.post("/api/v1/documents/", {"title": "x", "doc_type": "custom", "language": "ky", "content": {"type": "nope"}}, format="json")
    assert r.status_code == 400


def test_anonymous_401(api):
    assert api.get("/api/v1/documents/").status_code == 401


def test_autosave_patch_does_not_create_version(auth, user):
    d = make_doc(user)
    r = auth.patch(f"/api/v1/documents/{d.id}/", {"content": doc_content("draft"), "autosave": True}, format="json")
    assert r.status_code == 200
    assert r.json()["current_version"] == 1
    assert r.json()["content"] == doc_content("draft")
    assert d.versions.count() == 1


def test_explicit_version_after_autosave_keeps_single_new_version(auth, user):
    d = make_doc(user)
    auth.patch(f"/api/v1/documents/{d.id}/", {"content": doc_content("draft"), "autosave": True}, format="json")
    r = auth.patch(f"/api/v1/documents/{d.id}/", {"content": doc_content("draft"), "note": "Бүттү"}, format="json")
    assert r.json()["current_version"] == 2
    assert d.versions.get(number=2).note == "Бүттү"
    assert d.versions.get(number=2).content == doc_content("draft")


def test_restore_after_autosave_snapshots_draft_first(auth, user):
    d = make_doc(user)
    auth.patch(f"/api/v1/documents/{d.id}/", {"content": doc_content("draft"), "autosave": True}, format="json")
    auth.post(f"/api/v1/documents/{d.id}/versions/1/restore/")
    d.refresh_from_db()
    assert d.current_version == 3
    assert d.versions.get(number=2).content == doc_content("draft")
    assert d.content == doc_content()


def test_patch_does_not_clobber_version_bumped_concurrently(auth, user):
    """A regeneration finishing between the PATCH's read and write must not be rolled back."""
    from unittest import mock

    from documents.serializers import DocumentSerializer
    from documents.services import save_version

    d = make_doc(user)
    real_validate = DocumentSerializer.validate

    def validate_and_race(self, attrs):
        save_version(Document.objects.get(pk=d.pk), doc_content("regenerated"), user, note="regenerate:full")
        return real_validate(self, attrs)

    with mock.patch.object(DocumentSerializer, "validate", validate_and_race):
        r = auth.patch(f"/api/v1/documents/{d.id}/", {"title": "Жаңы аталыш"}, format="json")
    assert r.status_code == 200
    d.refresh_from_db()
    assert d.current_version == 2
    assert d.content == doc_content("regenerated")
    assert d.title == "Жаңы аталыш"
    # and versioning still works afterwards
    auth.patch(f"/api/v1/documents/{d.id}/", {"content": doc_content("v3")}, format="json")
    d.refresh_from_db()
    assert d.current_version == 3


def test_save_version_survives_stale_current_version(user):
    from documents.services import save_version

    d = make_doc(user)
    save_version(d, doc_content("v2"), user)
    Document.objects.filter(pk=d.pk).update(current_version=1)  # stale write from elsewhere
    save_version(Document.objects.get(pk=d.pk), doc_content("v3"), user)
    assert sorted(d.versions.values_list("number", flat=True)) == [1, 2, 3]

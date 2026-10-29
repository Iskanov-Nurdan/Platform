import pytest
from rest_framework.test import APIClient

from documents.services import create_document, save_version

pytestmark = pytest.mark.django_db


def pm(*texts):
    return {"type": "doc", "content": [{"type": "paragraph", "content": [{"type": "text", "text": t}]} for t in texts]}


def test_template_roundtrip(auth, user):
    d = create_document(user, "lesson_plan", "План", "ky", pm("Шаблон тексти"))
    r = auth.post(f"/api/v1/documents/{d.id}/save-as-template/", {"title": "Менин шаблоным"}, format="json")
    assert r.status_code == 201
    tpls = auth.get("/api/v1/templates/").json()
    assert [t["title"] for t in tpls] == ["Менин шаблоным"]
    r = auth.post(f"/api/v1/templates/{tpls[0]['id']}/create-document/")
    assert r.status_code == 201
    assert r.json()["content"] == pm("Шаблон тексти") and r.json()["doc_type"] == "lesson_plan"


def test_templates_are_private(auth, user, make_user):
    d = create_document(user, "custom", "Д", "ky", pm("x"))
    tid = auth.post(f"/api/v1/documents/{d.id}/save-as-template/", {"title": "T"}, format="json").json()["id"]
    other = APIClient()
    other.force_authenticate(make_user(email="o@example.com"))
    assert other.get("/api/v1/templates/").json() == []
    assert other.post(f"/api/v1/templates/{tid}/create-document/").status_code == 404
    assert other.delete(f"/api/v1/templates/{tid}/").status_code == 404


def test_institution_templates_visible_to_everyone(auth, make_user):
    from documents.models import Template

    staff = make_user(email="adm@example.com")
    Template.objects.create(owner=staff, doc_type="syllabus", title="КМУ силлабусу", content=pm("шапка"), is_institution=True)
    assert [t["title"] for t in auth.get("/api/v1/templates/").json()] == ["КМУ силлабусу"]


def test_presets_scoped_to_owner(auth, make_user):
    r = auth.post("/api/v1/generator-presets/", {"generator_type": "lesson_plan", "name": "5-класс математика",
                                                  "parameters": {"subject": "Математика", "grade": "5"}}, format="json")
    assert r.status_code == 201
    assert len(auth.get("/api/v1/generator-presets/?generator_type=lesson_plan").json()) == 1
    assert auth.get("/api/v1/generator-presets/?generator_type=ktp").json() == []
    other = APIClient()
    other.force_authenticate(make_user(email="o@example.com"))
    assert other.get("/api/v1/generator-presets/?generator_type=lesson_plan").json() == []
    assert other.delete(f"/api/v1/generator-presets/{r.json()['id']}/").status_code == 404


def test_favorites(auth):
    assert auth.post("/api/v1/favorites/", {"generator_type": "test"}, format="json").status_code == 201
    assert auth.post("/api/v1/favorites/", {"generator_type": "test"}, format="json").status_code == 200
    assert auth.get("/api/v1/favorites/").json() == ["test"]
    assert auth.delete("/api/v1/favorites/test/").status_code == 204
    assert auth.get("/api/v1/favorites/").json() == []
    assert auth.post("/api/v1/favorites/", {"generator_type": "nope"}, format="json").status_code == 400


def test_compare_versions_ops(auth, user):
    d = create_document(user, "custom", "Д", "ky", pm("биринчи", "экинчи", "үчүнчү"))
    save_version(d, pm("биринчи", "экинчи өзгөрдү", "үчүнчү", "төртүнчү"), user)
    r = auth.get(f"/api/v1/documents/{d.id}/versions/compare/?a=1&b=2")
    assert r.status_code == 200
    ops = [x["op"] for x in r.json()]
    assert ops == ["same", "changed", "same", "added"]
    changed = r.json()[1]
    assert changed["a_text"] == "экинчи" and changed["b_text"] == "экинчи өзгөрдү"


def test_compare_other_user_404(auth, user, make_user):
    d = create_document(user, "custom", "Д", "ky", pm("x"))
    other = APIClient()
    other.force_authenticate(make_user(email="o@example.com"))
    assert other.get(f"/api/v1/documents/{d.id}/versions/compare/?a=1&b=1").status_code == 404

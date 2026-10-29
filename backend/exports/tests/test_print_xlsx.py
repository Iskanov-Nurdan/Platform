import io
import math

import pytest
from openpyxl import load_workbook
from pypdf import PdfReader

from generators.tests.helpers import all_text, generate

pytestmark = pytest.mark.django_db

CARDS = {"subject": "Биология", "grade": "6", "topic": "Өсүмдүктөр", "kind": "terms", "count": 10}
WS = {"subject": "Математика", "grade": "5", "topic": "Бөлчөктөр", "kind": "consolidation", "tasks_count": 5}


def body(r):
    return b"".join(r.streaming_content) if getattr(r, "streaming", False) else r.content


def test_cards_content_has_cards_and_answers(auth):
    d = generate(auth, "cards", CARDS)
    cards = [n for n in d.content["content"] if n["type"] == "heading" and n["attrs"].get("level") == 3]
    answers = [n for n in d.content["content"] if n["type"] == "paragraph" and (n.get("attrs") or {}).get("answer")]
    assert len(cards) == 10 and len(answers) == 10
    assert d.meta["print"] == {"page": "A4", "per_sheet": 4, "margins_mm": 10, "answers": False}


@pytest.mark.parametrize("per_sheet", [1, 2, 4, 6, 8])
def test_cards_pdf_grid_per_sheet(auth, per_sheet):
    d = generate(auth, "cards", CARDS)
    r = auth.patch(f"/api/v1/documents/{d.id}/", {"meta_print": {"page": "A4", "per_sheet": per_sheet, "margins_mm": 10, "answers": False}}, format="json")
    assert r.status_code == 200, r.content
    pdf = PdfReader(io.BytesIO(body(auth.get(f"/api/v1/documents/{d.id}/export/?format=pdf"))))
    assert len(pdf.pages) == math.ceil(10 / per_sheet)


def test_cards_pdf_a5_page_size(auth):
    d = generate(auth, "cards", CARDS)
    auth.patch(f"/api/v1/documents/{d.id}/", {"meta_print": {"page": "A5", "per_sheet": 2, "margins_mm": 8, "answers": True}}, format="json")
    pdf = PdfReader(io.BytesIO(body(auth.get(f"/api/v1/documents/{d.id}/export/?format=pdf"))))
    assert round(float(pdf.pages[0].mediabox.width)) == 420  # A5 width in points


def test_meta_print_validation(auth):
    d = generate(auth, "cards", CARDS)
    r = auth.patch(f"/api/v1/documents/{d.id}/", {"meta_print": {"page": "A3", "per_sheet": 5, "margins_mm": 50, "answers": False}}, format="json")
    assert r.status_code == 400


def _docx_text(data):
    from docx import Document

    return "\n".join(p.text for p in Document(io.BytesIO(data)).paragraphs)


def test_worksheet_without_answers_hides_answers(auth):
    d = generate(auth, "worksheet", {**WS, "with_answers": True}, language="ru")
    answer_text = next(all_text(n) for n in d.content["content"] if (n.get("attrs") or {}).get("answer"))
    hidden = _docx_text(body(auth.get(f"/api/v1/documents/{d.id}/export/?format=docx")))
    shown = _docx_text(body(auth.get(f"/api/v1/documents/{d.id}/export/?format=docx&answers=1")))
    assert answer_text not in hidden
    assert answer_text in shown


@pytest.mark.parametrize("kind", ["consolidation", "review", "independent", "practice", "research", "group", "self_assessment", "reflection"])
def test_worksheet_kinds(auth, kind):
    d = generate(auth, "worksheet", {**WS, "kind": kind})
    assert len([n for n in d.content["content"] if n["type"] == "heading" and n["attrs"]["level"] == 3]) == 5


def test_ktp_xlsx_has_rows_and_kyrgyz(auth):
    d = generate(auth, "ktp", {"subject": "Математика", "grade": "5", "academic_year": "2026-2027", "total_hours": 10,
                               "lessons_per_week": 2, "topics": ["Бөлчөктөр", "Ондук бөлчөктөр"]})
    r = auth.get(f"/api/v1/documents/{d.id}/export/?format=xlsx")
    assert r.status_code == 200
    ws = load_workbook(io.BytesIO(body(r))).active
    values = [[c.value for c in row] for row in ws.iter_rows()]
    flat = " ".join(str(v) for row in values for v in row if v is not None)
    assert "Бөлчөктөр" in flat and "Ондук бөлчөктөр" in flat
    assert any(row[0] == "№" for row in values)


def test_xlsx_only_for_ktp(auth):
    d = generate(auth, "worksheet", WS)
    assert auth.get(f"/api/v1/documents/{d.id}/export/?format=xlsx").status_code == 400


def test_attempts_xlsx_owner_only(auth, make_user, api):
    d = generate(auth, "test", {"subject": "Математика", "grade": "6", "topic": "Бөлчөктөр", "questions_count": 5})
    tid = auth.post("/api/v1/tests/publish/", {"document_id": str(d.id)}, format="json").json()[0]["id"]
    a = auth.post("/api/v1/test-attempts/", {"test_id": tid}, format="json").json()
    auth.post(f"/api/v1/test-attempts/{a['id']}/submit/", {"answers": []}, format="json")
    r = auth.get(f"/api/v1/tests/{tid}/attempts/export/")
    assert r.status_code == 200
    rows = list(load_workbook(io.BytesIO(body(r))).active.iter_rows(values_only=True))
    assert len(rows) == 2 and "t@example.com" in rows[1]
    api.force_authenticate(make_user(email="x@example.com"))
    assert api.get(f"/api/v1/tests/{tid}/attempts/export/").status_code == 404

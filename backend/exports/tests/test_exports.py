import io
from urllib.parse import unquote

import pytest
from docx import Document as Docx
from pptx import Presentation

from documents.services import create_document
from generators.tests.helpers import generate

pytestmark = pytest.mark.django_db

CONTENT = {
    "type": "doc",
    "content": [
        {"type": "heading", "attrs": {"level": 1}, "content": [{"type": "text", "text": "Өнөр ңүү"}]},
        {"type": "paragraph", "content": [{"type": "text", "text": "Калың ", "marks": [{"type": "bold"}]}, {"type": "text", "text": "текст"}]},
        {"type": "bulletList", "content": [{"type": "listItem", "content": [{"type": "paragraph", "content": [{"type": "text", "text": "пункт"}]}]}]},
        {"type": "table", "content": [
            {"type": "tableRow", "content": [{"type": "tableHeader", "content": [{"type": "paragraph", "content": [{"type": "text", "text": "А"}]}]},
                                             {"type": "tableHeader", "content": [{"type": "paragraph", "content": [{"type": "text", "text": "Б"}]}]}]},
            {"type": "tableRow", "content": [{"type": "tableCell", "content": [{"type": "paragraph", "content": [{"type": "text", "text": "Үй"}]}]},
                                             {"type": "tableCell", "content": [{"type": "paragraph"}]}]},
        ]},
    ],
}

TEST_PARAMS = {"subject": "Математика", "grade": "6", "topic": "Бөлчөктөр", "questions_count": 5, "variants": 2,
               "kinds": ["single", "short", "matching"]}


def export(client, doc_id, fmt, extra=""):
    return client.get(f"/api/v1/documents/{doc_id}/export/?format={fmt}{extra}")


def body(r):
    return b"".join(r.streaming_content) if getattr(r, "streaming", False) else r.content


@pytest.fixture
def text_doc(user):
    return create_document(user, "custom", "Сабак ңөү", "ky", CONTENT)


def test_docx_keeps_kyrgyz_letters_and_table(auth, text_doc):
    r = export(auth, text_doc.id, "docx")
    assert r.status_code == 200
    assert r["Content-Type"].startswith("application/vnd.openxmlformats-officedocument.wordprocessingml")
    d = Docx(io.BytesIO(body(r)))
    text = "\n".join(p.text for p in d.paragraphs)
    assert "Өнөр ңүү" in text
    assert d.paragraphs[0].style.name == "Heading 1"
    assert len(d.tables) == 1
    assert d.tables[0].cell(1, 0).text == "Үй"
    bold_runs = [r for p in d.paragraphs for r in p.runs if r.bold]
    assert bold_runs and bold_runs[0].text.startswith("Калың")


def test_pdf_embeds_dejavu_font(auth, text_doc):
    r = export(auth, text_doc.id, "pdf")
    assert r.status_code == 200 and r["Content-Type"] == "application/pdf"
    data = body(r)
    assert data.startswith(b"%PDF")
    assert b"DejaVuSans" in data


def test_pptx_slide_count_and_notes(auth):
    d = generate(auth, "presentation", {"topic": "Суу", "subject": "География", "audience": "6", "slides_count": 6, "speaker_notes": True, "style": "medium"})
    r = export(auth, d.id, "pptx")
    assert r.status_code == 200
    prs = Presentation(io.BytesIO(body(r)))
    assert len(prs.slides) == 6
    assert all(s.has_notes_slide and s.notes_slide.notes_text_frame.text for s in prs.slides)
    titles = [s.shapes.title.text for s in prs.slides if s.shapes.title is not None]
    assert "Суу" in titles[0]


def test_presentation_pdf(auth):
    d = generate(auth, "presentation", {"topic": "Суу", "subject": "География", "audience": "6", "slides_count": 5})
    r = export(auth, d.id, "pdf")
    assert r.status_code == 200 and body(r).startswith(b"%PDF")


def _docx_text(r):
    d = Docx(io.BytesIO(body(r)))
    parts = [p.text for p in d.paragraphs]
    for t in d.tables:
        parts += [c.text for row in t.rows for c in row.cells]
    return "\n".join(parts)


def test_test_export_without_answers_hides_answers(auth):
    d = generate(auth, "test", TEST_PARAMS)
    text = _docx_text(export(auth, d.id, "docx"))
    assert "A" in text and "B" in text
    q = d.content["variants"][0]["questions"][0]
    assert q["text"] in text
    assert "Жооптор" not in text and "Ответы" not in text
    assert q["explanation"] not in text


def test_test_export_with_answers(auth):
    d = generate(auth, "test", TEST_PARAMS)
    text = _docx_text(export(auth, d.id, "docx", "&answers=1"))
    assert "Жооптор" in text
    assert d.content["variants"][0]["questions"][0]["explanation"] in text


def test_test_pdf(auth):
    d = generate(auth, "test", TEST_PARAMS)
    assert body(export(auth, d.id, "pdf", "&answers=1")).startswith(b"%PDF")


@pytest.mark.parametrize("gen,params", [
    ("ktp", {"subject": "Математика", "grade": "5", "academic_year": "2026-2027", "total_hours": 34, "lessons_per_week": 1}),
    ("lesson_plan", {"subject": "Математика", "grade": "5", "topic": "Бөлчөктөр", "model": "5e"}),
])
def test_generated_docs_export_to_docx_and_pdf(auth, gen, params):
    d = generate(auth, gen, params)
    assert export(auth, d.id, "docx").status_code == 200
    assert body(export(auth, d.id, "pdf")).startswith(b"%PDF")


def test_pptx_for_text_doc_400(auth, text_doc):
    assert export(auth, text_doc.id, "pptx").status_code == 400


def test_unknown_format_400(auth, text_doc):
    assert export(auth, text_doc.id, "exe").status_code == 400


def test_export_other_user_404(api, text_doc, make_user):
    api.force_authenticate(make_user(email="x@example.com"))
    assert export(api, text_doc.id, "docx").status_code == 404


def test_filename_is_utf8_encoded(auth, text_doc):
    cd = export(auth, text_doc.id, "docx")["Content-Disposition"]
    assert cd.startswith("attachment;")
    assert "filename*=UTF-8''" in cd
    assert unquote(cd.split("UTF-8''")[1]) == "Сабак ңөү.docx"


def test_export_is_audited(auth, text_doc):
    from audit.models import AuditLog

    export(auth, text_doc.id, "docx")
    assert AuditLog.objects.filter(action="document.export").count() == 1

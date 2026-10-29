import io

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile

pytestmark = pytest.mark.django_db

TEXT = "Суу айлануусу — табияттагы суунун тынымсыз кыймылы. Күн суу бетин ысытат."


def docx_bytes():
    from docx import Document

    d = Document()
    d.add_paragraph(TEXT)
    buf = io.BytesIO()
    d.save(buf)
    return buf.getvalue()


def pdf_bytes():
    from reportlab.lib.pagesizes import A4
    from reportlab.pdfgen import canvas

    from exports.pdf import _register

    _register()
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    c.setFont("DejaVuSans", 11)
    c.drawString(40, 800, TEXT)
    c.save()
    return buf.getvalue()


def upload(client, name, data, ctype):
    return client.post("/api/v1/uploads/", {"file": SimpleUploadedFile(name, data, content_type=ctype)}, format="multipart")


@pytest.mark.parametrize("name,maker,ctype", [
    ("a.txt", lambda: TEXT.encode(), "text/plain"),
    ("a.docx", docx_bytes, "application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
    ("a.pdf", pdf_bytes, "application/pdf"),
])
def test_upload_txt_docx_pdf_extracts_text(auth, name, maker, ctype):
    r = upload(auth, name, maker(), ctype)
    assert r.status_code == 201, r.content
    assert "Суу айлануусу" in r.json()["preview"]
    assert r.json()["chars"] > 20


def test_upload_too_large_rejected(auth, settings):
    settings.UPLOAD_MAX_BYTES = 100
    r = upload(auth, "big.txt", b"x" * 101, "text/plain")
    assert r.status_code == 400


def test_upload_bad_type_rejected(auth):
    assert upload(auth, "a.exe", b"MZ\x00", "application/octet-stream").status_code == 400


def test_upload_empty_text_rejected(auth):
    assert upload(auth, "a.txt", b"   ", "text/plain").status_code == 400


def test_other_user_upload_404(auth, make_user, api):
    uid = upload(auth, "a.txt", TEXT.encode(), "text/plain").json()["id"]
    api.force_authenticate(make_user(email="o@example.com"))
    assert api.get(f"/api/v1/uploads/{uid}/").status_code == 404

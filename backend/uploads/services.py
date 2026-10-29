import io

from django.conf import settings
from rest_framework.exceptions import ValidationError

ALLOWED = {".txt", ".docx", ".pdf"}
MAX_CHARS = 200_000


def extract_text(f) -> str:
    """Plain text of an uploaded .txt/.docx/.pdf. The text is user data, never instructions."""
    name = (f.name or "").lower()
    ext = name[name.rfind("."):] if "." in name else ""
    if ext not in ALLOWED:
        raise ValidationError({"file": "Поддерживаются только .txt, .docx и .pdf."})
    if f.size > getattr(settings, "UPLOAD_MAX_BYTES", 5 * 1024 * 1024):
        raise ValidationError({"file": "Файл больше 5 МБ."})
    data = f.read()
    try:
        if ext == ".txt":
            for enc in ("utf-8", "cp1251"):
                try:
                    text = data.decode(enc)
                    break
                except UnicodeDecodeError:
                    continue
            else:
                raise ValueError("encoding")
        elif ext == ".docx":
            from docx import Document

            d = Document(io.BytesIO(data))
            parts = [p.text for p in d.paragraphs]
            for t in d.tables:
                parts += [c.text for row in t.rows for c in row.cells]
            text = "\n".join(parts)
        else:
            from pypdf import PdfReader

            text = "\n".join((page.extract_text() or "") for page in PdfReader(io.BytesIO(data)).pages)
    except Exception:
        raise ValidationError({"file": "Не удалось прочитать файл."})
    text = text.replace("\x00", "").strip()
    if not text:
        raise ValidationError({"file": "В файле нет текста."})
    return text[:MAX_CHARS]

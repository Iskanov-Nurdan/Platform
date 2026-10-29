import io

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.pdfgen import canvas

from exports.pdf import _register


def render(cert, lang: str) -> bytes:
    _register()
    e = cert.enrollment
    course = e.course
    name = getattr(getattr(e.user, "profile", None), "full_name", "") or e.user.email
    ky = lang == "ky"
    buf = io.BytesIO()
    w, h = landscape(A4)
    c = canvas.Canvas(buf, pagesize=(w, h))
    c.setTitle(f"Certificate {cert.number}")
    c.setStrokeColor(colors.HexColor("#1C2B5A"))
    c.setLineWidth(3)
    c.rect(30, 30, w - 60, h - 60)
    c.setStrokeColor(colors.HexColor("#C8433A"))
    c.setLineWidth(1.5)
    c.line(70, 40, 70, h - 40)
    c.setFillColor(colors.HexColor("#1C2B5A"))
    c.setFont("DejaVuSans-Bold", 34)
    c.drawCentredString(w / 2, h - 140, "СЕРТИФИКАТ")
    c.setFont("DejaVuSans", 15)
    c.drawCentredString(w / 2, h - 185, "Ушул менен ырасталат" if ky else "Настоящим подтверждается, что")
    c.setFont("DejaVuSans-Bold", 26)
    c.drawCentredString(w / 2, h - 235, name)
    c.setFont("DejaVuSans", 15)
    c.drawCentredString(w / 2, h - 280, "төмөнкү программаны ийгиликтүү аяктады:" if ky else "успешно завершил(а) программу")
    c.setFont("DejaVuSans-Bold", 19)
    c.drawCentredString(w / 2, h - 315, course.title_ky if ky else course.title_ru)
    c.setFont("DejaVuSans", 12)
    c.drawCentredString(w / 2, h - 345, f"{course.duration_hours} {'саат' if ky else 'ч.'}")
    c.setFont("DejaVuSans", 11)
    c.setFillColor(colors.HexColor("#5B6475"))
    c.drawString(100, 80, f"№ {cert.number} · {cert.issued_at:%d.%m.%Y}")
    c.drawRightString(w - 70, 80, ("Текшерүү: " if ky else "Проверка: ") + f"/certificates/{cert.number}")
    c.drawString(100, 62, "Конструктивдүү мугалим / Конструктивный учитель")
    c.save()
    return buf.getvalue()

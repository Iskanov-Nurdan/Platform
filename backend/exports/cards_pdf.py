"""Cards laid out N per sheet with dashed cut lines (ТЗ §12)."""
import io
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, A5
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas
from reportlab.platypus import Frame, Paragraph

from .pdf import BODY, HEAD, _register
from .prosemirror import runs_of, to_doc

GRID = {1: (1, 1), 2: (1, 2), 4: (2, 2), 6: (2, 3), 8: (2, 4)}  # columns, rows


def split_cards(doc: dict) -> list[list[dict]]:
    cards, cur = [], None
    for n in doc.get("content", []):
        if n.get("type") == "heading" and int((n.get("attrs") or {}).get("level", 1)) == 3:
            cur = [n]
            cards.append(cur)
        elif cur is not None:
            cur.append(n)
    return cards


def _flow(nodes):
    out = []
    for n in nodes:
        text = "".join(escape(r.text) for r in runs_of(n))
        style = HEAD[3] if n.get("type") == "heading" else BODY
        if (n.get("attrs") or {}).get("answer"):
            text = f"<i>{text}</i>"
        if text:
            out.append(Paragraph(text, style))
    return out


def render(document, answers: bool = False) -> bytes:
    _register()
    pr = (document.meta or {}).get("print") or {}
    size = A5 if pr.get("page") == "A5" else A4
    margin = float(pr.get("margins_mm", 10)) * mm
    cols, rows = GRID.get(int(pr.get("per_sheet", 4)), (2, 2))
    cards = split_cards(to_doc(document, answers))
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=size)
    c.setTitle(document.title)
    w, h = size
    cw, ch = (w - 2 * margin) / cols, (h - 2 * margin) / rows
    per = cols * rows
    for start in range(0, max(len(cards), 1), per):
        for k, card in enumerate(cards[start : start + per]):
            col, row = k % cols, k // cols
            x, y = margin + col * cw, h - margin - (row + 1) * ch
            c.setDash(4, 3)
            c.setStrokeColor(colors.HexColor("#9aa4b2"))
            c.rect(x, y, cw, ch)
            c.setDash()
            Frame(x + 4 * mm, y + 4 * mm, cw - 8 * mm, ch - 8 * mm, showBoundary=0).addFromList(_flow(card), c)
        c.showPage()
    c.save()
    return buf.getvalue()

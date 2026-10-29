import io
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4, A5
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import ListFlowable, ListItem, Paragraph, SimpleDocTemplate, Spacer
from reportlab.platypus import Table as RLTable
from reportlab.platypus import TableStyle

from .prosemirror import Heading, ListBlock, Para, Table, to_doc, walk

FONTS = Path(__file__).parent / "fonts"
_registered = False


def _register():
    global _registered
    if _registered:
        return
    pdfmetrics.registerFont(TTFont("DejaVuSans", str(FONTS / "DejaVuSans.ttf")))
    pdfmetrics.registerFont(TTFont("DejaVuSans-Bold", str(FONTS / "DejaVuSans-Bold.ttf")))
    pdfmetrics.registerFont(TTFont("DejaVuSans-Oblique", str(FONTS / "DejaVuSans-Oblique.ttf")))
    pdfmetrics.registerFont(TTFont("DejaVuSans-BoldOblique", str(FONTS / "DejaVuSans-BoldOblique.ttf")))
    from reportlab.lib.fonts import addMapping

    addMapping("DejaVuSans", 0, 0, "DejaVuSans")
    addMapping("DejaVuSans", 1, 0, "DejaVuSans-Bold")
    addMapping("DejaVuSans", 0, 1, "DejaVuSans-Oblique")
    addMapping("DejaVuSans", 1, 1, "DejaVuSans-BoldOblique")
    _registered = True


BODY = ParagraphStyle("body", fontName="DejaVuSans", fontSize=10.5, leading=14.5, alignment=TA_LEFT, spaceAfter=4)
CELL = ParagraphStyle("cell", parent=BODY, fontSize=9, leading=12, spaceAfter=0)
HEAD = {
    1: ParagraphStyle("h1", parent=BODY, fontName="DejaVuSans-Bold", fontSize=16, leading=20, spaceBefore=6, spaceAfter=8),
    2: ParagraphStyle("h2", parent=BODY, fontName="DejaVuSans-Bold", fontSize=13, leading=17, spaceBefore=8, spaceAfter=4),
    3: ParagraphStyle("h3", parent=BODY, fontName="DejaVuSans-Bold", fontSize=11.5, leading=15, spaceBefore=6, spaceAfter=3),
}


def _markup(runs) -> str:
    out = []
    for r in runs:
        s = escape(r.text).replace("\n", "<br/>")
        if r.bold:
            s = f"<b>{s}</b>"
        if r.italic:
            s = f"<i>{s}</i>"
        out.append(s)
    return "".join(out)


def render(document, answers: bool = False) -> bytes:
    _register()
    buf = io.BytesIO()
    pr = (document.meta or {}).get("print") or {}
    size = A5 if pr.get("page") == "A5" else A4
    margin = float(pr.get("margins_mm", 18)) * mm
    pdf = SimpleDocTemplate(buf, pagesize=size, leftMargin=margin, rightMargin=margin, topMargin=margin, bottomMargin=margin,
                            title=document.title, author="Конструктивный учитель")
    story = []
    for block in walk(to_doc(document, answers)):
        if isinstance(block, Heading):
            story.append(Paragraph(_markup(block.runs), HEAD[block.level]))
        elif isinstance(block, Para):
            story.append(Paragraph(_markup(block.runs), BODY) if block.runs else Spacer(1, 6))
        elif isinstance(block, ListBlock):
            items = [ListItem(Paragraph(_markup(i), BODY), leftIndent=12) for i in block.items]
            story.append(ListFlowable(items, bulletType="1" if block.ordered else "bullet", start="1" if block.ordered else "•",
                                      bulletFontName="DejaVuSans", leftIndent=14))
        elif isinstance(block, Table):
            cols = max((len(r) for r in block.rows), default=0)
            if not cols:
                continue
            data = [[Paragraph(_markup(c), CELL) for c in r] + [""] * (cols - len(r)) for r in block.rows]
            weights = [
                max(3, min(40, max((len("".join(r.text for r in row[j])) for row in block.rows if j < len(row)), default=3)))
                for j in range(cols)
            ]
            widths = [max(46, pdf.width * w / sum(weights)) for w in weights]
            widths = [w * pdf.width / sum(widths) for w in widths]
            t = RLTable(data, colWidths=widths, repeatRows=1 if block.header else 0)
            style = [("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#9aa4b2")), ("VALIGN", (0, 0), (-1, -1), "TOP")]
            if block.header:
                style.append(("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#e8eef6")))
            t.setStyle(TableStyle(style))
            story += [t, Spacer(1, 8)]
    if not story:
        story.append(Spacer(1, 1))
    pdf.build(story)
    return buf.getvalue()

import io

from docx import Document as Docx
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from docx.shared import Pt

from .prosemirror import Heading, ListBlock, Para, Table, to_doc, walk

FONT = "Times New Roman"


def _runs(paragraph, runs):
    for r in runs:
        parts = r.text.split("\n")
        for i, part in enumerate(parts):
            if i:
                paragraph.add_run().add_break()
            run = paragraph.add_run(part)
            run.bold = r.bold or None
            run.italic = r.italic or None


def _setup(doc):
    style = doc.styles["Normal"]
    style.font.name = FONT
    style.font.size = Pt(12)
    style.element.rPr.rFonts.set(qn("w:eastAsia"), FONT)
    for name in ("Heading 1", "Heading 2", "Heading 3"):
        st = doc.styles[name]
        st.font.name = FONT
        st.element.rPr.rFonts.set(qn("w:ascii"), FONT)
        st.element.rPr.rFonts.set(qn("w:hAnsi"), FONT)
    for section in doc.sections:
        section.left_margin = section.right_margin = Pt(56)


def render(document, answers: bool = False) -> bytes:
    doc = Docx()
    _setup(doc)
    for block in walk(to_doc(document, answers)):
        if isinstance(block, Heading):
            _runs(doc.add_heading(level=block.level), block.runs)
        elif isinstance(block, Para):
            _runs(doc.add_paragraph(), block.runs)
        elif isinstance(block, ListBlock):
            for item in block.items:
                _runs(doc.add_paragraph(style="List Number" if block.ordered else "List Bullet"), item)
        elif isinstance(block, Table):
            cols = max((len(r) for r in block.rows), default=0)
            if not cols:
                continue
            table = doc.add_table(rows=len(block.rows), cols=cols)
            table.style = "Table Grid"
            for i, row in enumerate(block.rows):
                for j, cell_runs in enumerate(row):
                    cell = table.cell(i, j)
                    p = cell.paragraphs[0]
                    _runs(p, cell_runs)
                    if block.header and i == 0:
                        for run in p.runs:
                            run.bold = True
                        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            doc.add_paragraph()
    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()

import io

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.util import Emu, Pt

SCHEMES = {
    "blue": ("1F4E8C", "E8F0FA"),
    "green": ("2E7D4F", "E9F5EE"),
    "orange": ("C2571A", "FDF0E6"),
    "purple": ("5B3A8C", "F1ECF8"),
}
LAYOUT = {"title": 0, "bullets": 1, "section": 2, "two_column": 3, "table": 5, "quote": 5}


def _rgb(hexstr):
    return RGBColor.from_string(hexstr)


def _fill_background(slide, color):
    bg = slide.background.fill
    bg.solid()
    bg.fore_color.rgb = _rgb(color)


def _style_text(frame, color, size=None):
    for p in frame.paragraphs:
        for r in p.runs:
            r.font.color.rgb = _rgb(color)
            if size:
                r.font.size = Pt(size)


def render(document) -> bytes:
    c = document.content
    accent, tint = SCHEMES.get(c.get("color_scheme", "blue"), SCHEMES["blue"])
    style = c.get("style", "simple")
    prs = Presentation()
    prs.slide_width, prs.slide_height = Emu(12192000), Emu(6858000)  # 16:9

    for s in c.get("slides", []):
        layout = s.get("layout", "bullets")
        slide = prs.slides.add_slide(prs.slide_layouts[LAYOUT.get(layout, 1)])
        dark = style == "creative" and layout in ("title", "section", "quote")
        if style == "medium":
            _fill_background(slide, tint)
        elif dark:
            _fill_background(slide, accent)
        text_color = "FFFFFF" if dark else "1E2430"
        title_color = "FFFFFF" if dark else accent

        if slide.shapes.title is not None:
            slide.shapes.title.text = s.get("title", "")
            _style_text(slide.shapes.title.text_frame, title_color)

        bodies = [ph for ph in slide.placeholders if ph.placeholder_format.idx != 0]
        bullets = s.get("bullets", [])
        if layout == "title" and bodies:
            bodies[0].text = " · ".join(bullets)
            _style_text(bodies[0].text_frame, text_color)
        elif layout == "two_column" and len(bodies) >= 2:
            half = (len(bullets) + 1) // 2
            for ph, chunk in ((bodies[0], bullets[:half]), (bodies[1], bullets[half:])):
                ph.text_frame.text = "\n".join(chunk)
                _style_text(ph.text_frame, text_color)
        elif layout == "table" and s.get("table"):
            tbl = s["table"]
            rows, cols = len(tbl["rows"]) + 1, max(1, len(tbl["header"]))
            left, top = Emu(600000), Emu(1600000)
            width, height = prs.slide_width - Emu(1200000), Emu(400000) * rows
            shape = slide.shapes.add_table(rows, cols, left, top, width, height).table
            for j, h in enumerate(tbl["header"]):
                shape.cell(0, j).text = str(h)
            for i, r in enumerate(tbl["rows"], 1):
                for j, v in enumerate(r[:cols]):
                    shape.cell(i, j).text = str(v)
        elif layout == "quote":
            box = slide.shapes.add_textbox(Emu(900000), Emu(2400000), prs.slide_width - Emu(1800000), Emu(1600000))
            box.text_frame.word_wrap = True
            box.text_frame.text = "\n".join(bullets)
            _style_text(box.text_frame, text_color, 28)
        elif bodies:
            bodies[0].text_frame.text = "\n".join(bullets)
            _style_text(bodies[0].text_frame, text_color)

        if s.get("notes"):
            slide.notes_slide.notes_text_frame.text = s["notes"]

    buf = io.BytesIO()
    prs.save(buf)
    return buf.getvalue()

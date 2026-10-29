import io

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill

from .prosemirror import Table, walk

HEADER_FILL = PatternFill("solid", fgColor="E8EEF6")


def _text(runs):
    return "".join(r.text for r in runs).strip()


def _sheet(title: str):
    wb = Workbook()
    ws = wb.active
    ws.title = "KTP"
    ws.append([title])
    ws["A1"].font = Font(bold=True, size=13)
    ws.append([])
    return wb, ws


def _finish(wb, ws, header_row: int) -> bytes:
    for cell in ws[header_row]:
        cell.font = Font(bold=True)
        cell.fill = HEADER_FILL
    for col in ws.columns:
        letter = col[0].column_letter
        longest = max((len(str(c.value)) for c in col[1:] if c.value is not None), default=8)
        ws.column_dimensions[letter].width = min(max(6, longest + 2), 60)
        for c in col:
            c.alignment = Alignment(wrap_text=True, vertical="top")
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def ktp(document) -> bytes:
    wb, ws = _sheet(document.title)
    table = next((b for b in walk(document.content) if isinstance(b, Table)), None)
    for row in (table.rows if table else []):
        ws.append([_coerce(_text(c)) for c in row])
    return _finish(wb, ws, 3)


def _coerce(v: str):
    return int(v) if v.isdigit() else v


def attempts(test, rows: list[dict]) -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.title = "Results"
    topics = sorted({t for r in rows for t in r["by_topic"]})
    ws.append(["Email", "Score", "Max", "Submitted"] + topics)
    for r in rows:
        ws.append([r["user_email"], r["score"], r["max_score"], r["submitted_at"]]
                  + [f"{r['by_topic'].get(t, {}).get('score', 0)}/{r['by_topic'].get(t, {}).get('max', 0)}" for t in topics])
    return _finish(wb, ws, 1)

"""Flatten ProseMirror JSON (and test/presentation content) into simple blocks for renderers."""
from dataclasses import dataclass, field
from typing import Iterator


@dataclass
class Run:
    text: str
    bold: bool = False
    italic: bool = False


@dataclass
class Heading:
    level: int
    runs: list[Run]


@dataclass
class Para:
    runs: list[Run]


@dataclass
class ListBlock:
    ordered: bool
    items: list[list[Run]] = field(default_factory=list)


@dataclass
class Table:
    rows: list[list[list[Run]]]
    header: bool


def runs_of(node: dict) -> list[Run]:
    out = []
    for child in node.get("content", []) or []:
        if child.get("type") == "text":
            marks = {m.get("type") for m in child.get("marks", []) or []}
            out.append(Run(child.get("text", ""), "bold" in marks, "italic" in marks))
        elif child.get("type") == "hardBreak":
            out.append(Run("\n"))
        else:
            out.extend(runs_of(child))
    return out


def _cell_runs(cell: dict) -> list[Run]:
    runs = []
    for i, block in enumerate(cell.get("content", []) or []):
        if i:
            runs.append(Run("\n"))
        runs.extend(runs_of(block))
    return runs


def _list_items(node: dict) -> list[list[Run]]:
    items = []
    for li in node.get("content", []) or []:
        runs = []
        for block in li.get("content", []) or []:
            if block.get("type") in ("bulletList", "orderedList"):
                for sub in _list_items(block):
                    runs.append(Run("\n– "))
                    runs.extend(sub)
            else:
                runs.extend(runs_of(block))
        items.append(runs)
    return items


def walk(doc: dict) -> Iterator:
    for node in doc.get("content", []) or []:
        kind = node.get("type")
        if kind == "heading":
            yield Heading(min(int(node.get("attrs", {}).get("level", 1)), 3), runs_of(node))
        elif kind == "paragraph":
            yield Para(runs_of(node))
        elif kind in ("bulletList", "orderedList"):
            yield ListBlock(kind == "orderedList", _list_items(node))
        elif kind == "table":
            rows = node.get("content", []) or []
            header = bool(rows) and all(c.get("type") == "tableHeader" for c in rows[0].get("content", []))
            yield Table([[_cell_runs(c) for c in r.get("content", [])] for r in rows], header)
        elif kind == "blockquote":
            yield from walk(node)


# --- converters for non-ProseMirror content -------------------------------------------------

def _p(text, bold=False, italic=False):
    return {"type": "paragraph", "content": [{"type": "text", "text": str(text), "marks": ([{"type": "bold"}] if bold else []) + ([{"type": "italic"}] if italic else [])}]} if str(text) else {"type": "paragraph"}


def _h(level, text):
    return {"type": "heading", "attrs": {"level": level}, "content": [{"type": "text", "text": str(text)}]}


def _list(items, ordered=False):
    return {"type": "orderedList" if ordered else "bulletList",
            "content": [{"type": "listItem", "content": [_p(i)]} for i in items]}


def _table(header, rows):
    def cell(kind, s):
        return {"type": kind, "content": [_p(s)]}

    return {"type": "table", "content": [{"type": "tableRow", "content": [cell("tableHeader", c) for c in header]}]
            + [{"type": "tableRow", "content": [cell("tableCell", c) for c in r]} for r in rows]}


def presentation_to_doc(content: dict, lang: str) -> dict:
    nodes = []
    for i, s in enumerate(content.get("slides", []), 1):
        nodes.append(_h(2, f"{i}. {s.get('title', '')}"))
        if s.get("bullets"):
            nodes.append(_list(s["bullets"]))
        if s.get("table"):
            nodes.append(_table(s["table"].get("header", []), s["table"].get("rows", [])))
        if s.get("notes"):
            nodes.append(_p(("Баяндамачы үчүн: " if lang == "ky" else "Заметки: ") + s["notes"], italic=True))
    return {"type": "doc", "content": nodes}


def _fmt_answer(q: dict, lang: str) -> str:
    a, kind = q.get("answer"), q["kind"]
    opts = {o["id"]: o["text"] for o in q.get("options", [])}
    if kind == "single":
        return opts.get(a, str(a))
    if kind == "multiple":
        return "; ".join(opts.get(x, str(x)) for x in a or [])
    if kind == "true_false":
        return ("Туура" if a else "Туура эмес") if lang == "ky" else ("Верно" if a else "Неверно")
    if kind == "matching":
        return "; ".join(f"{p['left']} — {p['right']}" for p in q.get("pairs", []))
    if kind in ("ordering", "fill_blank", "short"):
        return " → ".join(map(str, a or [])) if kind == "ordering" else ", ".join(map(str, a or []))
    return str(a or "")


def test_to_doc(content: dict, lang: str, answers: bool = False) -> dict:
    ky = lang == "ky"
    nodes = [_h(1, content.get("title", "")),
             _p(("Убакыт: " if ky else "Время: ") + f"{content.get('time_limit_min', 30)} " + ("мүн." if ky else "мин."))]
    for v in content.get("variants", []):
        nodes.append(_h(2, ("Вариант " if not ky else "Вариант ") + v["label"]))
        for i, q in enumerate(v["questions"], 1):
            pts = f" ({q.get('points', 1)} {'балл' if not ky else 'упай'})"
            nodes.append(_p(f"{i}. {q.get('text', '')}{pts}", bold=True))
            if q["kind"] in ("single", "multiple"):
                nodes.append(_list([o["text"] for o in q.get("options", [])]))
            elif q["kind"] == "true_false":
                nodes.append(_list(["Туура / Туура эмес" if ky else "Верно / Неверно"]))
            elif q["kind"] == "matching":
                lefts = [p["left"] for p in q.get("pairs", [])]
                rights = sorted(p["right"] for p in q.get("pairs", []))
                nodes.append(_table(["", ""], [[l, r] for l, r in zip(lefts, rights)]))
            elif q["kind"] == "ordering":
                nodes.append(_list(sorted(q.get("items", []))))
            elif q["kind"] in ("short", "fill_blank", "long"):
                nodes.append(_p("_" * 60))
    if answers:
        nodes.append(_h(1, "Жооптор" if ky else "Ответы"))
        for v in content.get("variants", []):
            nodes.append(_h(2, "Вариант " + v["label"]))
            for i, q in enumerate(v["questions"], 1):
                nodes.append(_p(f"{i}. {_fmt_answer(q, lang)}", bold=True))
                if q.get("explanation"):
                    nodes.append(_p(q["explanation"], italic=True))
    return {"type": "doc", "content": nodes}


def strip_answers(doc: dict) -> dict:
    """Drop paragraphs marked as teacher answers (worksheets, cards)."""
    return {**doc, "content": [n for n in doc.get("content", []) if not (n.get("attrs") or {}).get("answer")]}


def to_doc(document, answers: bool = False) -> dict:
    if document.doc_type in ("worksheet", "cards") and not answers:
        return strip_answers(document.content)
    if document.doc_type == "presentation":
        return presentation_to_doc(document.content, document.language)
    if document.doc_type == "test":
        return test_to_doc(document.content, document.language, answers)
    return document.content

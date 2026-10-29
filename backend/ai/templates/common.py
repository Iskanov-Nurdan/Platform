"""ProseMirror (TipTap) node builders shared by mock templates."""


def t(lang: str, ky: str, ru: str) -> str:
    return ky if lang == "ky" else ru


def text(s: str, bold: bool = False, italic: bool = False) -> dict:
    node = {"type": "text", "text": s}
    marks = ([{"type": "bold"}] if bold else []) + ([{"type": "italic"}] if italic else [])
    if marks:
        node["marks"] = marks
    return node


def _inline(s) -> list[dict]:
    if isinstance(s, list):
        return [n for n in s if n.get("text")]
    return [text(s)] if s else []


def p(s="", **attrs) -> dict:
    node = {"type": "paragraph"}
    content = _inline(s)
    if content:
        node["content"] = content
    return node


def bp(label: str, value: str) -> dict:
    """Paragraph with bold label: value."""
    return p([text(f"{label}: ", bold=True), text(value)])


def h(level: int, s: str, section: str | None = None, **extra) -> dict:
    attrs = {"level": level}
    if section:
        attrs["section"] = section
    attrs.update(extra)
    return {"type": "heading", "attrs": attrs, "content": _inline(s)}


def _items(items) -> list[dict]:
    return [{"type": "listItem", "content": [p(i)]} for i in items]


def ul(items) -> dict:
    return {"type": "bulletList", "content": _items(items)}


def ol(items) -> dict:
    return {"type": "orderedList", "attrs": {"start": 1}, "content": _items(items)}


def _cell(kind: str, s) -> dict:
    return {"type": kind, "attrs": {"colspan": 1, "rowspan": 1, "colwidth": None}, "content": [p(str(s))]}


def table(header: list, rows: list[list]) -> dict:
    trs = [{"type": "tableRow", "content": [_cell("tableHeader", c) for c in header]}]
    trs += [{"type": "tableRow", "content": [_cell("tableCell", c) for c in r]} for r in rows]
    return {"type": "table", "content": trs}


def doc(*nodes) -> dict:
    flat = []
    for n in nodes:
        if isinstance(n, list):
            flat.extend(x for x in n if x)
        elif n:
            flat.append(n)
    return {"type": "doc", "content": flat}


def disclaimer(lang: str) -> dict:
    return p(
        [
            text(
                t(
                    lang,
                    "Материал жасалма интеллекттин жардамы менен даярдалды жана мугалимдин текшерүүсүн талап кылат.",
                    "Материал подготовлен с помощью ИИ и требует проверки педагогом.",
                ),
                italic=True,
            )
        ]
    )


LONGER = {
    "ky": "Кошумча: бул бөлүмдү окуучулардын даярдык деңгээлине жараша өзгөртүүгө болот; практикалык мисалдарды жергиликтүү турмуштан алуу сунушталат, ал эми ар бир этаптын аягында кыскача кайтарым байланыш уюштуруу пайдалуу.",
    "ru": "Дополнительно: раздел можно адаптировать к уровню подготовки учащихся; практические примеры рекомендуется брать из местного контекста, а в конце каждого этапа полезно организовать короткую обратную связь.",
}


def apply_mode(content: dict, mode: str, lang: str) -> dict:
    """Generic shorter/longer transform for ProseMirror docs: per heading-delimited section."""
    if mode not in ("shorter", "longer"):
        return content
    out, para_seen = [], False
    nodes = content.get("content", [])
    for i, n in enumerate(nodes):
        if n["type"] == "heading":
            para_seen = False
            out.append(n)
            continue
        if mode == "shorter" and n["type"] == "paragraph":
            if para_seen:
                continue
            para_seen = True
        out.append(n)
        next_is_heading = i + 1 >= len(nodes) or nodes[i + 1]["type"] == "heading"
        if mode == "longer" and next_is_heading and i > 0:
            out.append(p(LONGER[lang]))
    return {**content, "content": out}

"""Reference scenarios for generator quality checks (ТЗ §20.1). Each check returns a list of problems."""
import re


def _text(node) -> str:
    out = []

    def walk(n):
        if isinstance(n, dict):
            if n.get("type") == "text":
                out.append(n.get("text", ""))
            for v in n.values():
                walk(v)
        elif isinstance(n, list):
            for v in n:
                walk(v)

    walk(node)
    return " ".join(out)


def _sections(doc):
    return {(n.get("attrs") or {}).get("section") for n in doc.get("content", []) if n.get("type") == "heading"}


def _minutes(doc):
    return [int(m) for n in doc.get("content", []) if n.get("type") == "heading" and (n.get("attrs") or {}).get("stage")
            for m in re.findall(r"\((\d+)\s*(?:мүн|мин)", _text(n))]


def common(doc, params, lang):
    problems = []
    text = _text(doc).lower()
    if lang == "ky" and not re.search("[ңөү]", text):
        problems.append("no Kyrgyz letters in ky output")
    if "официально соответствует" in text or "расмий түрдө шайкеш" in text:
        problems.append("claims official compliance")
    return problems


def check_lesson_plan(doc, p, lang):
    m = _minutes(doc)
    probs = [] if sum(m) == p["duration_minutes"] else [f"stage minutes {sum(m)} != {p['duration_minutes']}"]
    expected = {"classic": 8, "5e": 5, "levels": 4, "3e": 3}[p["model"]]
    return probs + ([] if len(m) == expected else [f"{len(m)} stages, expected {expected}"])


def check_ktp(doc, p, lang):
    table = next((n for n in doc["content"] if n["type"] == "table"), None)
    if not table:
        return ["no KTP table"]
    hours = sum(int(_text(r["content"][2])) for r in table["content"][1:])
    return [] if hours == p["total_hours"] else [f"hours {hours} != {p['total_hours']}"]


def check_sections(required):
    return lambda doc, p, lang: [f"missing section {s}" for s in required if s not in _sections(doc)]


def check_presentation(doc, p, lang):
    n = len(doc.get("slides", []))
    return [] if n == p["slides_count"] else [f"{n} slides, expected {p['slides_count']}"]


def check_test(doc, p, lang):
    probs = []
    variants = doc.get("variants", [])
    if len(variants) != p["variants"]:
        probs.append("variant count")
    for v in variants:
        if len(v["questions"]) != p["questions_count"]:
            probs.append(f"variant {v['label']} has {len(v['questions'])} questions")
        for q in v["questions"]:
            if q["answer"] in (None, "", []):
                probs.append(f"empty answer in {v['label']}")
            # arithmetic answers are recomputed, not trusted
            m = re.match(r"^(\d+) [×x] (\d+)", q["text"])
            if q["kind"] == "single" and m:
                right = next(o["text"] for o in q["options"] if o["id"] == q["answer"])
                if int(right) != int(m.group(1)) * int(m.group(2)):
                    probs.append(f"wrong arithmetic answer: {q['text']} -> {right}")
            m = re.match(r"^(\d+) [−-] (\d+)", q["text"])
            if q["kind"] == "short" and m and q["answer"][0] != str(int(m.group(1)) - int(m.group(2))):
                probs.append(f"wrong short answer: {q['text']}")
    return probs


def check_exam(doc, p, lang):
    tickets = [s for s in _sections(doc) if s and s.startswith("ticket-")]
    return [] if len(tickets) == p["tickets_count"] else [f"{len(tickets)} tickets"]


def check_count_h3(key):
    def check(doc, p, lang):
        n = sum(1 for x in doc["content"] if x["type"] == "heading" and x["attrs"].get("level") == 3)
        return [] if n == p[key] else [f"{n} items, expected {p[key]}"]
    return check


SOURCE = ("Фотосинтез — это процесс образования органических веществ на свету. Он идёт в хлоропластах. "
          "Хлорофилл поглощает свет. В результате выделяется кислород. Кислород нужен для дыхания живых организмов.")
SOURCE_KY = ("Фотосинтез — бул өсүмдүктөрдүн жарыкта органикалык заттарды түзүү процесси. Ал хлоропласттарда жүрөт. "
             "Хлорофилл жарыкты сиңирет. Натыйжада кычкылтек бөлүнүп чыгат. Кычкылтек тирүү организмдердин дем алуусу үчүн керек.")


def check_summary(doc, p, lang):
    src = p["source_text"]
    sents = [s.strip() for n in doc["content"] if n["type"] in ("paragraph", "bulletList", "orderedList") and not (n.get("attrs") or {}).get("service")
             for s in re.split(r"(?<=[.!?])\s+", _text(n)) if s.strip()]
    return [f"sentence not in source: {s[:40]}" for s in sents if s not in src]


def check_speech(doc, p, lang):
    table = next((n for n in doc["content"] if n["type"] == "table"), None)
    total = sum(int(_text(r["content"][1]).split()[0]) for r in table["content"][1:]) if table else -1
    return [] if total == p["duration_minutes"] else [f"timing {total} != {p['duration_minutes']}"]


SCENARIOS = [
    ("lesson_plan", {"subject": "Математика", "grade": "5", "topic": "Бөлчөктөр", "duration_minutes": 45, "model": "5e"}, check_lesson_plan),
    ("lesson_plan", {"subject": "Тарых", "grade": "8", "topic": "Улуу Жибек жолу", "duration_minutes": 80, "model": "classic"}, check_lesson_plan),
    ("ktp", {"subject": "Математика", "grade": "5", "academic_year": "2026-2027", "total_hours": 34, "lessons_per_week": 1}, check_ktp),
    ("ktp", {"subject": "Биология", "grade": "7", "academic_year": "2026-2027", "total_hours": 68, "lessons_per_week": 2, "topics": ["Клетка", "Өсүмдүктөр", "Жаныбарлар"]}, check_ktp),
    ("umk", {"discipline": "Педагогика", "audience": "1-курс", "hours": 60}, check_sections(["goals", "lectures", "assessment", "literature"])),
    ("syllabus", {"discipline": "Педагогика", "program": "Башталгыч билим", "semester": "1", "teacher": "Асанова Г.", "credits": 4, "hours": 120, "schedule_weeks": 15},
     check_sections(["goals", "content", "grading", "rules", "literature", "schedule"])),
    ("presentation", {"topic": "Суу айлануусу", "subject": "География", "audience": "6", "slides_count": 10, "style": "creative"}, check_presentation),
    ("test", {"subject": "Математика", "grade": "6", "topic": "Көбөйтүү", "questions_count": 12, "variants": 3, "kinds": ["single", "short", "true_false"]}, check_test),
    ("exam", {"subject": "Тарых", "grade": "9", "topics": ["Манас", "Кыргыз каганаты"], "tickets_count": 8, "questions_per_ticket": 2}, check_exam),
    ("module_work", {"subject": "Биология", "grade": "8", "module_title": "Клетка", "topics": ["Түзүлүшү"], "part": "complex"}, check_sections(["variant-1", "variant-2", "variant-3", "criteria"])),
    ("worksheet", {"subject": "Математика", "grade": "5", "topic": "Бөлчөктөр", "kind": "practice", "tasks_count": 6}, check_count_h3("tasks_count")),
    ("cards", {"subject": "Биология", "grade": "6", "topic": "Өсүмдүктөр", "kind": "terms", "count": 8}, check_count_h3("count")),
    ("summary", {"source_text": SOURCE, "mode": "theses"}, check_summary),
    ("referat", {"topic": "Экология", "subject": "Биология", "sources": ["Асанов А. Экология. 2020"]}, check_sections(["introduction", "chapter-1", "conclusion", "literature"])),
    ("srs", {"topic": "Санарип билим", "subject": "Педагогика"}, check_sections(["plan", "goals", "structure", "conclusions"])),
    ("business_doc", {"template": "application", "fields": {"full_name": "Асанова Айгүл", "addressee": "Директорго", "request": "өргүү"}},
     lambda doc, p, lang: [] if "Асанова Айгүл" in _text(doc) else ["field not filled"]),
    ("speech", {"topic": "Медиа сабаттуулук", "duration_minutes": 7}, check_speech),
]

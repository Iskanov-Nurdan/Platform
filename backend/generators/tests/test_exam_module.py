import re
from collections import Counter

import pytest

from generators.tests.helpers import all_text, generate, headings, post

pytestmark = pytest.mark.django_db

EXAM = {"subject": "Тарых", "grade": "9", "topics": ["Улуу Жибек жолу", "Кыргыз каганаты", "Манас эпосу"],
        "tickets_count": 6, "questions_per_ticket": 3}


def ticket_questions(content):
    """{ticket_no: [question texts]} from h2 ticket sections followed by an ordered list."""
    nodes, out, cur = content["content"], {}, None
    for n in nodes:
        sec = (n.get("attrs") or {}).get("section") or ""
        if n["type"] == "heading" and sec.startswith("ticket-"):
            cur = int(sec.split("-")[1])
            out[cur] = []
        elif n["type"] == "heading":
            cur = None
        elif cur is not None and n["type"] == "orderedList":
            out[cur] += [all_text(li) for li in n["content"]]
    return out


def test_exam_ticket_count_and_no_duplicates_within_ticket(auth):
    d = generate(auth, "exam", EXAM)
    tq = ticket_questions(d.content)
    assert sorted(tq) == list(range(1, 7))
    for qs in tq.values():
        assert len(qs) == 3
        assert len(set(qs)) == 3


def test_exam_balanced_covers_topics(auth):
    d = generate(auth, "exam", EXAM, language="ru")
    for qs in ticket_questions(d.content).values():
        joined = " ".join(qs)
        assert sum(t in joined for t in EXAM["topics"]) == 3


def test_exam_contains_criteria_and_reference_answers(auth):
    d = generate(auth, "exam", EXAM, language="ru")
    secs = {(h.get("attrs") or {}).get("section") for h in headings(d.content)}
    assert {"questions", "theory", "practice", "criteria", "answers", "methodical"} <= secs
    assert any(n["type"] == "table" for n in d.content["content"])


def test_exam_without_answers(auth):
    d = generate(auth, "exam", {**EXAM, "include_answers": False}, language="ru")
    assert "answers" not in {(h.get("attrs") or {}).get("section") for h in headings(d.content)}


def test_exam_ky_text(auth):
    assert re.search("[ңөү]", all_text(generate(auth, "exam", EXAM).content))


def test_exam_validation(auth):
    assert post(auth, "exam", {**EXAM, "tickets_count": 0}).status_code == 400
    assert post(auth, "exam", {**EXAM, "topics": []}).status_code == 400


MOD = {"subject": "Биология", "grade": "8", "module_title": "Клетка", "topics": ["Клетканын түзүлүшү", "Бөлүнүү"], "part": "theory"}


def variant_tasks(content):
    out, cur = {}, None
    for n in content["content"]:
        sec = (n.get("attrs") or {}).get("section") or ""
        if n["type"] == "heading" and sec.startswith("variant-"):
            cur = sec
            out[cur] = []
        elif n["type"] == "heading":
            cur = None
        elif cur and n["type"] == "orderedList":
            out[cur] += [all_text(li) for li in n["content"]]
    return out


def test_module_three_variants_no_repeats(auth):
    d = generate(auth, "module_work", MOD)
    vt = variant_tasks(d.content)
    assert len(vt) == 3
    assert all(len(v) == 6 for v in vt.values())
    every = [t for v in vt.values() for t in v]
    assert len(every) == len(set(every))


def test_module_parts_change_task_kinds(auth):
    theory = all_text(generate(auth, "module_work", MOD, language="ru").content)
    practice = all_text(generate(auth, "module_work", {**MOD, "part": "practice"}, language="ru").content)
    assert "Объясните" in theory or "Дайте определение" in theory
    assert "Решите" in practice or "Выполните" in practice

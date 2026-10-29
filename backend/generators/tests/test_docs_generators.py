from datetime import date

import pytest

from generators.tests.helpers import all_text, find_table, generate, headings, post, table_rows
from generators.types.ktp import validate_hours

pytestmark = pytest.mark.django_db

KTP = {
    "subject": "Математика", "grade": "5", "academic_year": "2026-2027", "total_hours": 34,
    "lessons_per_week": 1, "topics": ["Натуралдык сандар", "Бөлчөктөр", "Ондук бөлчөктөр", "Пайыздар"],
    "start_date": "2026-09-07", "end_date": "2027-05-25",
}


def test_ktp_hours_sum_equals_total(auth):
    d = generate(auth, "ktp", KTP)
    rows = table_rows(find_table(d.content))[1:]
    assert len(rows) == 4
    assert sum(int(r[2]) for r in rows) == 34
    assert rows[1][1] == "Бөлчөктөр"


def test_ktp_dates_follow_lessons_per_week(auth):
    d = generate(auth, "ktp", {**KTP, "total_hours": 4, "lessons_per_week": 2, "topics": ["A", "B", "C", "D"]})
    rows = table_rows(find_table(d.content))[1:]
    # 2 lessons a week starting Monday 2026-09-07: Mon, Thu, Mon, Thu
    assert [r[3] for r in rows] == ["07.09.2026", "10.09.2026", "14.09.2026", "17.09.2026"]


def test_ktp_proposes_topics_when_empty(auth):
    d = generate(auth, "ktp", {**KTP, "topics": []})
    rows = table_rows(find_table(d.content))[1:]
    assert len(rows) >= 5
    assert sum(int(r[2]) for r in rows) == 34


def test_ktp_uses_source_program_topics(auth):
    d = generate(auth, "ktp", {**KTP, "topics": [], "source_program": "Көбөйтүү\n\nБөлүү\nТеңдемелер\n"})
    rows = table_rows(find_table(d.content))[1:]
    assert [r[1] for r in rows] == ["Көбөйтүү", "Бөлүү", "Теңдемелер"]


def test_ktp_warns_when_dates_exceed_end(auth):
    d = generate(auth, "ktp", {**KTP, "end_date": "2026-09-20"})
    assert any("2026" in w or "." in w for w in d.meta["warnings"])
    assert d.meta["warnings"]


def test_validate_hours_warns_on_mismatch_and_out_of_range_dates():
    rows = [
        {"n": 1, "topic": "A", "hours": 2, "date": date(2026, 9, 7)},
        {"n": 2, "topic": "B", "hours": 2, "date": date(2026, 9, 7)},
        {"n": 3, "topic": "C", "hours": 2, "date": date(2027, 6, 10)},
    ]
    w = validate_hours(rows, 10, "ru", end_date=date(2027, 5, 25), lessons_per_week=1)
    assert len(w) == 3
    assert any("10" in x and "6" in x for x in w)  # sum mismatch
    assert validate_hours(rows[:1], 2, "ru", end_date=date(2027, 5, 25), lessons_per_week=1) == []


def test_ktp_end_before_start_400(auth):
    r = post(auth, "ktp", {**KTP, "start_date": "2027-01-10", "end_date": "2026-09-01"})
    assert r.status_code == 400


def test_ktp_bad_academic_year_400(auth):
    assert post(auth, "ktp", {**KTP, "academic_year": "2026"}).status_code == 400


def test_umk_contains_only_selected_sections_in_order(auth):
    d = generate(auth, "umk", {"discipline": "Биология", "audience": "7-класс", "hours": 68, "sections": ["literature", "goals", "lectures"]})
    secs = [h["attrs"]["section"] for h in headings(d.content)]
    assert secs == ["goals", "lectures", "literature"]


def test_umk_defaults_to_all_12_sections(auth):
    d = generate(auth, "umk", {"discipline": "Биология", "audience": "7-класс", "hours": 68})
    assert len(headings(d.content)) == 12


def test_syllabus_requires_mandatory_fields(auth):
    r = post(auth, "syllabus", {"discipline": "Педагогика"})
    assert r.status_code == 400
    missing = set(r.json()["parameters"])
    assert {"program", "semester", "teacher", "credits", "hours", "schedule_weeks"} <= missing


def test_syllabus_schedule_has_weeks(auth):
    d = generate(auth, "syllabus", {
        "discipline": "Педагогика", "program": "Башталгыч билим берүү", "semester": "1", "teacher": "Асанова Г.",
        "credits": 4, "hours": 120, "schedule_weeks": 15,
    })
    tables = [n for n in d.content["content"] if n["type"] == "table"]
    schedule = tables[-1]
    assert len(schedule["content"]) == 16  # header + 15 weeks
    assert "Асанова Г." in all_text(d.content)


@pytest.mark.parametrize("gen,params", [
    ("ktp", KTP),
    ("umk", {"discipline": "Тарых", "audience": "9-класс", "hours": 34}),
    ("syllabus", {"discipline": "Тарых", "program": "Тарых", "semester": "2", "teacher": "Б", "credits": 3, "hours": 90, "schedule_weeks": 10}),
])
def test_outputs_ky_contain_kyrgyz_text(auth, gen, params):
    d = generate(auth, gen, params, language="ky")
    text = all_text(d.content)
    assert any(ch in text for ch in "ңөүҢӨҮ")


@pytest.mark.parametrize("gen,params", [
    ("ktp", KTP),
    ("umk", {"discipline": "Тарых", "audience": "9-класс", "hours": 34}),
    ("syllabus", {"discipline": "Тарых", "program": "Тарых", "semester": "2", "teacher": "Б", "credits": 3, "hours": 90, "schedule_weeks": 10}),
])
def test_no_official_compliance_claim(auth, gen, params):
    for lang in ("ky", "ru"):
        text = all_text(generate(auth, gen, params, language=lang).content).lower()
        assert "официально соответствует" not in text
        assert "расмий түрдө шайкеш" not in text
        assert ("требует проверки" in text) or ("текшерүүсүн талап" in text)


def test_umk_section_regeneration_keeps_other_sections(auth):
    d = generate(auth, "umk", {"discipline": "Биология", "audience": "7-класс", "hours": 68, "sections": ["goals", "lectures"]})
    c = d.content
    idx = next(i for i, n in enumerate(c["content"]) if n.get("attrs", {}).get("section") == "lectures")
    c["content"][idx + 1] = {"type": "paragraph", "content": [{"type": "text", "text": "мугалимдин тексти"}]}
    auth.patch(f"/api/v1/documents/{d.id}/", {"content": c}, format="json")
    r = auth.post(f"/api/v1/documents/{d.id}/regenerate/", {"section": "goals", "mode": "longer"}, format="json")
    assert r.status_code == 202
    d.refresh_from_db()
    assert "мугалимдин тексти" in all_text(d.content)

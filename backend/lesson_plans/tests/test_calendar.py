import pytest

from generators.tests.helpers import all_text, generate
from lesson_plans.calendar import parse_topics
from lesson_plans.models import CalendarPlan

pytestmark = pytest.mark.django_db
URL = "/api/v1/calendar-plans/"

PASTED = """1-чейрек (18 саат)
1. Натурал сандар (2 саат)
2. Бөлчөктөр
II четверть:
- Ондук бөлчөктөр
3\tПайыздар\t3
"""


def test_topic_mentioning_quarter_is_not_a_header():
    assert parse_topics("2-чейрек\n1-чейрек боюнча кайталоо") == [{"title": "1-чейрек боюнча кайталоо", "quarter": 2}]


def test_parse_topics_quarters_hours_and_table_rows():
    assert parse_topics(PASTED) == [
        {"title": "Натурал сандар", "quarter": 1, "hours": 2},
        {"title": "Бөлчөктөр", "quarter": 1},
        {"title": "Ондук бөлчөктөр", "quarter": 2},
        {"title": "Пайыздар", "quarter": 2, "hours": 3},
    ]


def test_teacher_creates_plan_and_sees_topics_by_grade(auth):
    r = auth.post(URL, {"subject": "Математика", "grade": "5", "text": PASTED}, format="json")
    assert r.status_code == 201, r.content
    assert len(r.json()["topics"]) == 4
    data = auth.get(URL, {"grade": "5"}).json()
    assert data["subjects"] == ["Математика"]
    assert data["plans"][0]["editable"] and data["plans"][0]["topics"][0]["title"] == "Натурал сандар"
    assert auth.get(URL, {"grade": "6"}).json()["plans"] == []
    assert auth.get(URL, {"grade": "5", "subject": "математика"}).json()["plans"]


def test_shared_plan_visible_but_not_editable(auth):
    plan = CalendarPlan.objects.create(subject="Тарых", grade="8", topics=[{"title": "Улуу Жибек жолу", "quarter": 1}])
    p = auth.get(URL, {"grade": "8"}).json()["plans"][0]
    assert p["source"] == "shared" and not p["editable"]
    assert auth.delete(f"{URL}{plan.id}/").status_code == 404


def test_other_teachers_plans_are_private(auth, django_user_model):
    other = django_user_model.objects.create_user("other@example.com", "pass12345")
    CalendarPlan.objects.create(owner=other, subject="Физика", grade="7", topics=[{"title": "Күч"}])
    assert auth.get(URL, {"grade": "7"}).json()["plans"] == []


def test_empty_text_rejected_and_bad_grade(auth):
    assert auth.post(URL, {"subject": "Математика", "grade": "5", "text": "   "}, format="json").status_code == 400
    assert auth.post(URL, {"subject": "Математика", "grade": "12", "text": "Тема"}, format="json").status_code == 400
    assert auth.get(URL, {"grade": "x"}).status_code == 400


def test_generated_ktp_topics_are_offered(auth):
    generate(auth, "ktp", {"subject": "Биология", "grade": "6", "academic_year": "2026-2027", "total_hours": 6,
                           "lessons_per_week": 2, "topics": ["Клетка", "Өсүмдүктөр"]})
    plans = auth.get(URL, {"grade": "6"}).json()["plans"]
    assert plans[0]["source"] == "ktp"
    assert [t["title"] for t in plans[0]["topics"]] == ["Клетка", "Өсүмдүктөр"]
    assert plans[0]["topics"][0]["hours"] == 3


def test_lesson_plan_has_2025_standard_sections(auth):
    d = generate(auth, "lesson_plan", {"subject": "Математика", "grade": "5", "topic": "Бөлчөктөр", "model": "classic", "quarter": 2})
    sections = [n["attrs"].get("section") for n in d.content["content"] if n["type"] == "heading"]
    for s in ("competencies", "results", "criteria"):
        assert s in sections
    text = all_text(d.content)
    assert "Маалыматтык компетенция" in text and "Предметтик компетенциялар" in text and "Дескрипторлор" in text
    assert "Чейрек" in text

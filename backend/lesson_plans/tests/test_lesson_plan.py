import re

import pytest

from generators.tests.helpers import all_text, generate, post
from lesson_plans.models import LessonModel

pytestmark = pytest.mark.django_db

BASE = {"subject": "Математика", "grade": "5", "topic": "Бөлчөктөр", "duration_minutes": 45}


def stage_blocks(content):
    """Return [(heading_node, [nodes until next h2])] for stage headings (attrs.stage == True)."""
    nodes = content["content"]
    out = []
    for i, n in enumerate(nodes):
        if n["type"] == "heading" and n["attrs"].get("stage"):
            j = i + 1
            while j < len(nodes) and not (nodes[j]["type"] == "heading" and nodes[j]["attrs"]["level"] <= 2):
                j += 1
            out.append((n, nodes[i + 1 : j]))
    return out


def minutes(heading):
    return int(re.search(r"(\d+)\s*(мүн|мин)", all_text(heading)).group(1))


def bold_labels(nodes):
    labels = []
    for n in nodes:
        for c in n.get("content", []) or []:
            if c.get("type") == "text" and any(m["type"] == "bold" for m in c.get("marks", [])):
                labels.append(c["text"])
    return labels


def test_classic_has_8_stages_in_custom_order(auth):
    order = ["org", "homework", "check", "new", "consolidation", "practice", "assessment", "reflection"]
    d = generate(auth, "lesson_plan", {**BASE, "model": "classic", "stage_order": order})
    keys = [h["attrs"]["section"] for h, _ in stage_blocks(d.content)]
    assert keys == order


def test_classic_default_order_from_spec(auth):
    d = generate(auth, "lesson_plan", {**BASE, "model": "classic"}, language="ru")
    names = [all_text(h) for h, _ in stage_blocks(d.content)]
    assert len(names) == 8
    assert "Организационный этап" in names[0] and "Домашнее задание" in names[-1]


def test_stage_order_with_unknown_key_400(auth):
    r = post(auth, "lesson_plan", {**BASE, "model": "classic", "stage_order": ["org", "nope"]})
    assert r.status_code == 400


def test_5e_each_stage_has_seven_parts(auth):
    d = generate(auth, "lesson_plan", {**BASE, "model": "5e"})
    blocks = stage_blocks(d.content)
    assert [h["attrs"]["section"] for h, _ in blocks] == ["engage", "explore", "explain", "elaborate", "evaluate"]
    for _, nodes in blocks:
        assert len(bold_labels(nodes)) == 7


def test_levels_has_four_levels_with_tasks_and_criteria(auth):
    d = generate(auth, "lesson_plan", {**BASE, "model": "levels"}, language="ru")
    text = all_text(d.content)
    for lvl in ("Базовый", "Средний", "Повышенный", "Творческий"):
        assert lvl in text
    work = next(body for h, body in stage_blocks(d.content) if h["attrs"]["section"] == "levels_work")
    h3 = [n for n in work if n["type"] == "heading" and n["attrs"]["level"] == 3]
    assert len(h3) == 4
    assert text.count("Критерии") >= 4 and text.count("Рекомендации") >= 4


def test_3e_stages_come_from_admin_editable_model(auth):
    m = LessonModel.objects.get(code="3e")
    m.stages = [
        {"key": "s1", "name_ky": "Кызыктыруу", "name_ru": "Вызов", "description_ky": "", "description_ru": "", "share": 0.3},
        {"key": "s2", "name_ky": "Түшүнүү", "name_ru": "Осмысление", "description_ky": "", "description_ru": "", "share": 0.5},
        {"key": "s3", "name_ky": "Ой толгоо", "name_ru": "Размышление", "description_ky": "", "description_ru": "", "share": 0.2},
    ]
    m.save()
    d = generate(auth, "lesson_plan", {**BASE, "model": "3e"}, language="ru")
    names = [all_text(h) for h, _ in stage_blocks(d.content)]
    assert [n.split(" (")[0] for n in names] == ["1. Вызов", "2. Осмысление", "3. Размышление"]


@pytest.mark.parametrize("model", ["classic", "5e", "levels", "3e"])
@pytest.mark.parametrize("duration", [45, 80])
def test_minutes_sum_equals_duration(auth, model, duration):
    d = generate(auth, "lesson_plan", {**BASE, "model": model, "duration_minutes": duration})
    assert sum(minutes(h) for h, _ in stage_blocks(d.content)) == duration


def test_result_has_reflection_assessment_homework(auth):
    d = generate(auth, "lesson_plan", {**BASE, "model": "5e"}, language="ru")
    text = all_text(d.content)
    assert "Рефлексия" in text and "Оценивание" in text and "Домашнее задание" in text


def test_inactive_model_rejected_400(auth):
    LessonModel.objects.filter(code="3e").update(is_active=False)
    assert post(auth, "lesson_plan", {**BASE, "model": "3e"}).status_code == 400


def test_spec_example_payload_accepted(auth):
    r = auth.post("/api/v1/generation-jobs/", {
        "generator_type": "lesson_plan",
        "language": "ky",
        "parameters": {
            "subject": "Математика", "grade": "5", "topic": "Дроби",
            "duration_minutes": 45, "model": "5e", "difficulty": "medium",
        },
    }, format="json")
    assert r.status_code == 202, r.content

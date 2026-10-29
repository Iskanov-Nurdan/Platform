from collections import Counter

import pytest

from generators.tests.helpers import generate, post

pytestmark = pytest.mark.django_db

ALL_KINDS = ["single", "multiple", "true_false", "matching", "ordering", "fill_blank", "short", "long"]
T = {
    "subject": "Математика", "grade": "6", "topic": "Бөлчөктөр", "questions_count": 10, "variants": 4,
    "kinds": ["single", "multiple", "true_false", "short"],
    "difficulty_mix": {"basic": 3, "medium": 3, "advanced": 2, "creative": 2},
    "thinking_types": ["informational", "practical", "problem", "logical", "creative"],
}


def blueprint(variant):
    return Counter((q["kind"], q["difficulty"], q["topic"], q["points"], q["thinking"]) for q in variant["questions"])


def test_variants_are_equivalent(auth):
    d = generate(auth, "test", T)
    vs = d.content["variants"]
    assert [v["label"] for v in vs] == ["A", "B", "C", "D"]
    assert all(len(v["questions"]) == 10 for v in vs)
    bp = blueprint(vs[0])
    assert all(blueprint(v) == bp for v in vs[1:])
    texts = [tuple(q["text"] for q in v["questions"]) for v in vs]
    assert len(set(texts)) == 4  # different wording per variant


def test_difficulty_mix_respected(auth):
    d = generate(auth, "test", T)
    c = Counter(q["difficulty"] for q in d.content["variants"][0]["questions"])
    assert c == {"basic": 3, "medium": 3, "advanced": 2, "creative": 2}


def test_difficulty_and_thinking_are_independent(auth):
    d = generate(auth, "test", {**T, "questions_count": 20, "difficulty_mix": {"basic": 5, "medium": 5, "advanced": 5, "creative": 5}})
    pairs = {(q["difficulty"], q["thinking"]) for q in d.content["variants"][0]["questions"]}
    assert ("advanced", "practical") in pairs
    assert ("basic", "creative") in pairs


def test_difficulty_mix_sum_mismatch_400(auth):
    r = post(auth, "test", {**T, "difficulty_mix": {"basic": 1, "medium": 1, "advanced": 1, "creative": 1}})
    assert r.status_code == 400
    assert "difficulty_mix" in r.json()["parameters"]


def test_difficulty_mix_defaults_when_omitted(auth):
    params = {k: v for k, v in T.items() if k != "difficulty_mix"}
    d = generate(auth, "test", params)
    assert len(d.content["variants"][0]["questions"]) == 10


def test_all_8_kinds_generated_when_requested(auth):
    d = generate(auth, "test", {**T, "kinds": ALL_KINDS, "questions_count": 8, "variants": 1,
                                "difficulty_mix": {"basic": 2, "medium": 2, "advanced": 2, "creative": 2}})
    assert {q["kind"] for q in d.content["variants"][0]["questions"]} == set(ALL_KINDS)


def test_every_question_has_answer_and_explanation(auth):
    d = generate(auth, "test", {**T, "kinds": ALL_KINDS, "questions_count": 8, "variants": 2,
                                "difficulty_mix": {"basic": 2, "medium": 2, "advanced": 2, "creative": 2}})
    for v in d.content["variants"]:
        for q in v["questions"]:
            assert q["answer"] not in (None, "", []), q
            assert q["explanation"]


def test_variants_over_4_400(auth):
    assert post(auth, "test", {**T, "variants": 5}).status_code == 400

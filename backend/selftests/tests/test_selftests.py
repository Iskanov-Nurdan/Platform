import pytest

from selftests.banks import BANKS
from selftests.models import SelfTestResult

pytestmark = pytest.mark.django_db


def all_answers(code, value):
    return {q["id"]: value for q in BANKS[code]["questions"]}


def test_list_is_public(api):
    r = api.get("/api/v1/self-tests/")
    assert r.status_code == 200
    codes = {t["code"]: t for t in r.json()}
    assert codes["ei"]["questions_count"] == 20 and codes["leader"]["questions_count"] == 24


def test_questions_endpoint_public(api):
    r = api.get("/api/v1/self-tests/ei/")
    assert r.status_code == 200 and len(r.json()["questions"]) == 20
    assert "reverse" not in r.json()["questions"][0]


def test_ei_scoring_with_reverse_items(api):
    r = api.post("/api/v1/self-tests/ei/submit/", {"answers": all_answers("ei", 5)}, format="json")
    assert r.status_code == 200
    scores = r.json()["scores"]
    assert set(scores) == {"self_awareness", "self_regulation", "motivation", "empathy", "social_skills"}
    assert any(v["score"] < v["max"] for v in scores.values())  # reverse items lower the total


def test_ei_best_answers_reach_high(api):
    best = {q["id"]: (1 if q.get("reverse") else 5) for q in BANKS["ei"]["questions"]}
    scores = api.post("/api/v1/self-tests/ei/submit/", {"answers": best}, format="json").json()["scores"]
    assert all(v["score"] == v["max"] and v["level"] == "high" for v in scores.values())


def test_leader_three_directions(api):
    r = api.post("/api/v1/self-tests/leader/submit/", {"answers": all_answers("leader", 3)}, format="json")
    assert set(r.json()["scores"]) == {"pedagogical", "psychological", "digital"}


def test_missing_answer_400(api):
    answers = all_answers("ei", 3)
    answers.pop(next(iter(answers)))
    assert api.post("/api/v1/self-tests/ei/submit/", {"answers": answers}, format="json").status_code == 400


def test_out_of_range_answer_400(api):
    answers = all_answers("ei", 3)
    answers[next(iter(answers))] = 9
    assert api.post("/api/v1/self-tests/ei/submit/", {"answers": answers}, format="json").status_code == 400


def test_anonymous_can_take_and_nothing_saved(api):
    api.post("/api/v1/self-tests/ei/submit/", {"answers": all_answers("ei", 4)}, format="json")
    assert SelfTestResult.objects.count() == 0


def test_history_only_own(auth, make_user, api):
    auth.post("/api/v1/self-tests/leader/submit/", {"answers": all_answers("leader", 4)}, format="json")
    assert len(auth.get("/api/v1/self-tests/history/").json()) == 1
    api.force_authenticate(make_user(email="o@example.com"))
    assert api.get("/api/v1/self-tests/history/").json() == []


def test_result_has_disclaimer_and_recommendations(api):
    body = api.post("/api/v1/self-tests/leader/submit/", {"answers": all_answers("leader", 2)}, format="json").json()
    assert body["disclaimer"]["ru"] and "аттестац" in body["disclaimer"]["ru"]
    assert body["recommendations"] and all(r["title_ru"] for r in body["recommendations"])
    assert all(v["description_ru"] for v in body["scores"].values())


def test_unknown_test_404(api):
    assert api.get("/api/v1/self-tests/nope/").status_code == 404

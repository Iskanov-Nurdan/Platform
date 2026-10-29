import pytest

from assessments.models import Test
from generators.tests.helpers import generate

pytestmark = pytest.mark.django_db

ALL_KINDS = ["single", "multiple", "true_false", "matching", "ordering", "fill_blank", "short", "long"]
PARAMS = {
    "subject": "Математика", "grade": "6", "topic": "Бөлчөктөр", "questions_count": 8, "variants": 2,
    "kinds": ALL_KINDS, "difficulty_mix": {"basic": 2, "medium": 2, "advanced": 2, "creative": 2},
}


def walk_keys(obj):
    if isinstance(obj, dict):
        for k, v in obj.items():
            yield k
            yield from walk_keys(v)
    elif isinstance(obj, list):
        for v in obj:
            yield from walk_keys(v)


@pytest.fixture
def published(auth):
    d = generate(auth, "test", PARAMS)
    r = auth.post("/api/v1/tests/publish/", {"document_id": str(d.id)}, format="json")
    assert r.status_code == 201, r.content
    return d, r.json()


def to_public(q, public_q, value):
    """Translate content option ids into the ids the published question exposes (matched by option text)."""
    if q["kind"] not in ("single", "multiple"):
        return value
    text_of = {o["id"]: o["text"] for o in q["options"]}
    pub = {o["text"]: o["id"] for o in public_q["payload"]["options"]}
    if q["kind"] == "single":
        return pub[text_of[value]]
    return [pub[text_of[v]] for v in value]


def correct_response(q):
    """Build the correct response for a content question (teacher view)."""
    return q["answer"][0] if q["kind"] == "short" else q["answer"]


def wrong_response(q):
    kind = q["kind"]
    if kind == "single":
        return next(o["id"] for o in q["options"] if o["id"] != q["answer"])
    if kind == "multiple":
        return [q["options"][0]["id"]] if q["options"][0]["id"] not in q["answer"] or len(q["answer"]) > 1 else [q["options"][-1]["id"]]
    if kind == "true_false":
        return not q["answer"]
    if kind in ("matching", "ordering"):
        return list(reversed(q["answer"]))
    if kind == "fill_blank":
        return ["xxx" for _ in q["answer"]]
    if kind == "short":
        return "xxx"
    return "my essay"


def take(client, test_id, answers):
    a = client.post("/api/v1/test-attempts/", {"test_id": test_id}, format="json")
    assert a.status_code == 201, a.content
    r = client.post(f"/api/v1/test-attempts/{a.json()['id']}/submit/", {"answers": answers}, format="json")
    return a.json()["id"], r


def test_publish_creates_one_test_per_variant(published):
    _, tests = published
    assert [t["variant_label"] for t in tests] == ["A", "B"]


def test_public_test_has_no_answers(auth, published):
    _, tests = published
    body = auth.get(f"/api/v1/tests/{tests[0]['id']}/").json()
    keys = set(walk_keys(body))
    assert "answer" not in keys and "explanation" not in keys
    assert len(body["questions"]) == 8


def test_public_ordering_items_are_shuffled_not_answer(auth, published):
    d, tests = published
    body = auth.get(f"/api/v1/tests/{tests[0]['id']}/").json()
    q = next(q for q in body["questions"] if q["kind"] == "ordering")
    content_q = next(x for x in d.content["variants"][0]["questions"] if x["kind"] == "ordering")
    assert sorted(q["payload"]["items"]) == sorted(content_q["answer"])
    assert q["payload"]["items"] != content_q["answer"]


@pytest.mark.parametrize("kind", ["single", "multiple", "true_false", "matching", "ordering", "fill_blank", "short"])
def test_grade_each_closed_kind(auth, published, kind):
    d, tests = published
    content_qs = d.content["variants"][0]["questions"]
    public = auth.get(f"/api/v1/tests/{tests[0]['id']}/").json()["questions"]
    idx = next(i for i, q in enumerate(content_qs) if q["kind"] == kind)
    qid = public[idx]["id"]
    _, r = take(auth, tests[0]["id"], [{"question_id": qid, "response": to_public(content_qs[idx], public[idx], correct_response(content_qs[idx]))}])
    ans = next(a for a in r.json()["answers"] if a["question_id"] == qid)
    assert ans["is_correct"] is True and ans["points_awarded"] == content_qs[idx]["points"]
    _, r = take(auth, tests[0]["id"], [{"question_id": qid, "response": to_public(content_qs[idx], public[idx], wrong_response(content_qs[idx]))}])
    ans = next(a for a in r.json()["answers"] if a["question_id"] == qid)
    assert ans["is_correct"] is False and ans["points_awarded"] == 0


def test_short_answer_is_case_and_space_insensitive(auth, published):
    d, tests = published
    content_qs = d.content["variants"][0]["questions"]
    public = auth.get(f"/api/v1/tests/{tests[0]['id']}/").json()["questions"]
    idx = next(i for i, q in enumerate(content_qs) if q["kind"] == "short")
    resp = "  " + str(content_qs[idx]["answer"][0]).upper() + " "
    _, r = take(auth, tests[0]["id"], [{"question_id": public[idx]["id"], "response": resp}])
    assert next(a for a in r.json()["answers"] if a["question_id"] == public[idx]["id"])["is_correct"] is True


def test_result_reveals_answers_and_explanations_after_submit(auth, published):
    _, tests = published
    _, r = take(auth, tests[0]["id"], [])
    body = r.json()
    assert body["max_score"] > 0 and body["score"] == 0
    assert all("correct_answer" in a and a["explanation"] for a in body["answers"])
    assert len(body["answers"]) == 8


def test_long_answer_needs_review_then_teacher_scores(auth, published):
    d, tests = published
    content_qs = d.content["variants"][0]["questions"]
    public = auth.get(f"/api/v1/tests/{tests[0]['id']}/").json()["questions"]
    idx = next(i for i, q in enumerate(content_qs) if q["kind"] == "long")
    qid = public[idx]["id"]
    attempt_id, r = take(auth, tests[0]["id"], [{"question_id": qid, "response": "Менин жообум"}])
    ans = next(a for a in r.json()["answers"] if a["question_id"] == qid)
    assert ans["needs_review"] is True and ans["points_awarded"] == 0
    before = r.json()["score"]
    rv = auth.post(f"/api/v1/test-attempts/{attempt_id}/review/", {"question_id": qid, "points": 2}, format="json")
    assert rv.status_code == 200, rv.content
    assert rv.json()["score"] == before + 2
    assert next(a for a in rv.json()["answers"] if a["question_id"] == qid)["needs_review"] is False
    too_many = auth.post(f"/api/v1/test-attempts/{attempt_id}/review/", {"question_id": qid, "points": 999}, format="json")
    assert too_many.status_code == 400


def test_result_by_topic(auth, published):
    _, tests = published
    _, r = take(auth, tests[0]["id"], [])
    by_topic = r.json()["by_topic"]
    assert sum(v["max"] for v in by_topic.values()) == r.json()["max_score"]


def test_submit_twice_409(auth, published):
    _, tests = published
    attempt_id, _ = take(auth, tests[0]["id"], [])
    r = auth.post(f"/api/v1/test-attempts/{attempt_id}/submit/", {"answers": []}, format="json")
    assert r.status_code == 409


def test_student_can_take_but_cannot_review_403(auth, published, make_user, api):
    _, tests = published
    student = make_user(email="s@example.com", roles=("registered", "student"))
    api.force_authenticate(student)
    attempt_id, r = take(api, tests[0]["id"], [])
    assert r.status_code == 200
    qid = r.json()["answers"][0]["question_id"]
    assert api.post(f"/api/v1/test-attempts/{attempt_id}/review/", {"question_id": qid, "points": 1}, format="json").status_code == 403


def test_other_user_cannot_submit_my_attempt(auth, published, make_user, api):
    _, tests = published
    a = auth.post("/api/v1/test-attempts/", {"test_id": tests[0]["id"]}, format="json").json()
    api.force_authenticate(make_user(email="x@example.com"))
    assert api.post(f"/api/v1/test-attempts/{a['id']}/submit/", {"answers": []}, format="json").status_code == 404


def test_publish_other_users_document_404(published, make_user, api):
    d, _ = published
    api.force_authenticate(make_user(email="x@example.com"))
    assert api.post("/api/v1/tests/publish/", {"document_id": str(d.id)}, format="json").status_code == 404


def test_republish_unpublishes_old(auth, published):
    d, tests = published
    auth.post("/api/v1/tests/publish/", {"document_id": str(d.id)}, format="json")
    assert Test.objects.filter(document=d, is_published=True).count() == 2
    assert auth.get(f"/api/v1/tests/{tests[0]['id']}/").status_code == 404


def test_teacher_sees_attempts_of_own_test(auth, published):
    _, tests = published
    take(auth, tests[0]["id"], [])
    r = auth.get(f"/api/v1/tests/{tests[0]['id']}/attempts/")
    assert r.status_code == 200 and len(r.json()) == 1


def test_result_says_who_can_review(auth, published, make_user, api):
    _, tests = published
    attempt_id, r = take(auth, tests[0]["id"], [])
    assert r.json()["can_review"] is True
    student = make_user(email="s2@example.com", roles=("registered", "student"))
    api.force_authenticate(student)
    _, r2 = take(api, tests[0]["id"], [])
    assert r2.json()["can_review"] is False


def test_list_published_tests_of_document(auth, published, make_user, api):
    d, tests = published
    r = auth.get(f"/api/v1/tests/?document_id={d.id}")
    assert r.status_code == 200
    assert [t["variant_label"] for t in r.json()] == ["A", "B"]
    api.force_authenticate(make_user(email="z@example.com"))
    assert api.get(f"/api/v1/tests/?document_id={d.id}").json() == []


def test_list_tests_bad_document_id_is_empty(auth):
    assert auth.get("/api/v1/tests/?document_id=nope").json() == []
    assert auth.get("/api/v1/tests/").json() == []


def test_public_option_ids_do_not_reveal_answers(auth, published):
    d, tests = published
    content_qs = d.content["variants"][0]["questions"]
    public = auth.get(f"/api/v1/tests/{tests[0]['id']}/").json()["questions"]
    for cq, pq in zip(content_qs, public):
        if cq["kind"] in ("single", "multiple"):
            public_ids = {o["id"] for o in pq["payload"]["options"]}
            assert public_ids.isdisjoint({o["id"] for o in cq["options"]})
            assert all(len(i) >= 8 for i in public_ids)


def test_student_cannot_retake_after_seeing_answers(published, make_user, api):
    _, tests = published
    api.force_authenticate(make_user(email="cheat@example.com", roles=("registered", "student")))
    first_id, r = take(api, tests[0]["id"], [])
    assert r.status_code == 200
    again = api.post("/api/v1/test-attempts/", {"test_id": tests[0]["id"]}, format="json")
    assert again.status_code == 409
    assert again.json()["attempt_id"] == first_id


def test_unfinished_attempt_is_resumed_not_duplicated(published, make_user, api):
    _, tests = published
    api.force_authenticate(make_user(email="slow@example.com", roles=("registered", "student")))
    a1 = api.post("/api/v1/test-attempts/", {"test_id": tests[0]["id"]}, format="json")
    a2 = api.post("/api/v1/test-attempts/", {"test_id": tests[0]["id"]}, format="json")
    assert a1.json()["id"] == a2.json()["id"]

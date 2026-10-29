import random
import secrets

from django.db import transaction
from django.utils import timezone

from .models import AnswerKey, Attempt, AttemptAnswer, Question, Test


def _public_payload(q: dict) -> dict:
    rng = random.Random(q["id"])
    kind = q["kind"]
    if kind in ("single", "multiple"):
        return {"options": q.get("options", [])}
    if kind == "matching":
        rights = [p["right"] for p in q.get("pairs", [])]
        shuffled = rights[:]
        while len(set(rights)) > 1 and shuffled == rights:
            rng.shuffle(shuffled)
        return {"left": [p["left"] for p in q.get("pairs", [])], "right": shuffled}
    if kind == "ordering":
        items = list(q.get("answer") or q.get("items") or [])
        shuffled = items[:]
        while len(set(items)) > 1 and shuffled == items:
            rng.shuffle(shuffled)
        return {"items": shuffled}
    if kind == "fill_blank":
        return {"blanks": max(1, q["text"].count("___"))}
    return {}


def _reissue_option_ids(q: dict) -> dict:
    """Give options fresh random ids so the public payload carries no hint (e.g. "o0") about the answer."""
    if q["kind"] not in ("single", "multiple") or not q.get("options"):
        return q
    mapping = {o["id"]: secrets.token_hex(6) for o in q["options"]}
    options = [{**o, "id": mapping[o["id"]]} for o in q["options"]]
    random.SystemRandom().shuffle(options)
    answer = q.get("answer")
    answer = mapping.get(answer, answer) if q["kind"] == "single" else [mapping.get(a, a) for a in (answer or [])]
    return {**q, "options": options, "answer": answer}


@transaction.atomic
def publish(document) -> list[Test]:
    Test.objects.filter(document=document, is_published=True).update(is_published=False)
    content = document.content
    tests = []
    for v in content["variants"]:
        test = Test.objects.create(
            owner=document.owner, document=document, variant_label=v["label"],
            title=content.get("title") or document.title, time_limit_min=content.get("time_limit_min") or 30,
        )
        for order, q in enumerate(v["questions"]):
            q = _reissue_option_ids(q)
            question = Question.objects.create(
                test=test, order=order, kind=q["kind"], text=q.get("text", ""), difficulty=q["difficulty"],
                thinking=q["thinking"], points=q.get("points", 1), topic=q.get("topic", ""), payload=_public_payload(q),
            )
            AnswerKey.objects.create(question=question, answer=q.get("answer"), explanation=q.get("explanation", ""))
        tests.append(test)
    return tests


def _norm(x) -> str:
    return " ".join(str(x).strip().lower().replace("ё", "е").split())


def check(kind: str, answer, response) -> bool | None:
    """True/False for auto-checked kinds; None when a teacher must review."""
    if kind == "long":
        return None
    if response is None:
        return False
    try:
        if kind == "single":
            return response == answer
        if kind == "multiple":
            return sorted(response) == sorted(answer)
        if kind == "true_false":
            return bool(response) is bool(answer) and isinstance(response, bool)
        if kind in ("matching", "ordering"):
            return [_norm(x) for x in response] == [_norm(x) for x in answer]
        if kind == "fill_blank":
            return len(response) == len(answer) and all(_norm(r) == _norm(a) for r, a in zip(response, answer))
        if kind == "short":
            return _norm(response) in {_norm(a) for a in answer}
    except TypeError:
        return False
    return False


def recompute(attempt: Attempt) -> Attempt:
    attempt.score = sum(a.points_awarded for a in attempt.answers.all())
    attempt.save(update_fields=["score", "updated_at"])
    return attempt


@transaction.atomic
def grade(attempt: Attempt, responses: dict) -> Attempt:
    questions = list(attempt.test.questions.select_related("key"))
    for q in questions:
        resp = responses.get(str(q.id))
        ok = check(q.kind, q.key.answer, resp)
        AttemptAnswer.objects.create(
            attempt=attempt, question=q, response=resp, is_correct=ok,
            points_awarded=q.points if ok else 0, needs_review=ok is None,
        )
    attempt.max_score = sum(q.points for q in questions)
    attempt.submitted_at = timezone.now()
    attempt.save(update_fields=["max_score", "submitted_at", "updated_at"])
    return recompute(attempt)

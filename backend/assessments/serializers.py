from rest_framework import serializers

from .models import Attempt, Question, Test


class PublicQuestionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Question
        fields = ["id", "order", "kind", "text", "difficulty", "thinking", "points", "topic", "payload"]


class PublicTestSerializer(serializers.ModelSerializer):
    questions = PublicQuestionSerializer(many=True)

    class Meta:
        model = Test
        fields = ["id", "title", "variant_label", "time_limit_min", "questions"]


def attempt_result(attempt: Attempt, viewer=None) -> dict:
    answers = {a.question_id: a for a in attempt.answers.select_related("question__key")}
    out, by_topic = [], {}
    for q in attempt.test.questions.select_related("key"):
        a = answers.get(q.id)
        topic = by_topic.setdefault(q.topic or "—", {"score": 0, "max": 0})
        topic["max"] += q.points
        topic["score"] += a.points_awarded if a else 0
        out.append({
            "question_id": str(q.id), "kind": q.kind, "text": q.text, "points": q.points,
            "response": a.response if a else None, "is_correct": a.is_correct if a else None,
            "points_awarded": a.points_awarded if a else 0, "needs_review": a.needs_review if a else False,
            "correct_answer": q.key.answer, "explanation": q.key.explanation, "payload": q.payload,
        })
    return {
        "id": str(attempt.id), "test_id": str(attempt.test_id), "title": attempt.test.title,
        "variant_label": attempt.test.variant_label, "user_email": attempt.user.email,
        "started_at": attempt.started_at, "submitted_at": attempt.submitted_at,
        "score": attempt.score, "max_score": attempt.max_score, "by_topic": by_topic, "answers": out,
        "can_review": viewer is not None and attempt.test.owner_id == viewer.id,
    }


class AttemptListSerializer(serializers.ModelSerializer):
    title = serializers.CharField(source="test.title")
    variant_label = serializers.CharField(source="test.variant_label")
    user_email = serializers.CharField(source="user.email")
    pending_review = serializers.SerializerMethodField()

    class Meta:
        model = Attempt
        fields = ["id", "test", "title", "variant_label", "user_email", "started_at", "submitted_at", "score", "max_score", "pending_review"]

    def get_pending_review(self, obj):
        return obj.answers.filter(needs_review=True).count()

"""Конструктор тестов (ТЗ §10): 8 форматов, сложность и тип мышления независимы, до 4 равноценных вариантов."""
from rest_framework import serializers
from rest_framework.exceptions import ValidationError

from ai.registry import register_template
from ai.templates import test as template
from ai.templates.common import t
from documents.validators import register as register_validator

from .. import registry

KINDS = ["single", "multiple", "true_false", "matching", "ordering", "fill_blank", "short", "long"]
DIFFICULTIES = ["basic", "medium", "advanced", "creative"]
THINKING = ["informational", "practical", "problem", "logical", "creative"]
POINTS = {"basic": 1, "medium": 2, "advanced": 3, "creative": 4}
LABELS = ["A", "B", "C", "D"]


class TestParams(serializers.Serializer):
    subject = serializers.CharField(max_length=100, label="Предмет")
    grade = serializers.CharField(max_length=30, label="Класс")
    topic = serializers.CharField(max_length=200, label="Тема")
    topics = serializers.ListField(child=serializers.CharField(max_length=200), required=False, default=list, max_length=10, label="Подтемы")
    questions_count = serializers.IntegerField(min_value=5, max_value=40, default=10, label="Количество вопросов")
    variants = serializers.IntegerField(min_value=1, max_value=4, default=1, label="Количество вариантов")
    kinds = serializers.ListField(child=serializers.ChoiceField(choices=KINDS), min_length=1, default=["single", "multiple", "true_false"], label="Форматы вопросов")
    difficulty_mix = serializers.DictField(child=serializers.IntegerField(min_value=0), required=False, label="Распределение по сложности")
    thinking_types = serializers.ListField(child=serializers.ChoiceField(choices=THINKING), required=False, default=list, label="Типы мышления")
    time_limit_min = serializers.IntegerField(min_value=5, max_value=240, default=30, label="Время, мин")

    def validate(self, attrs):
        n = attrs["questions_count"]
        mix = attrs.get("difficulty_mix")
        if mix:
            unknown = set(mix) - set(DIFFICULTIES)
            if unknown:
                raise serializers.ValidationError({"difficulty_mix": f"Неизвестные уровни: {', '.join(sorted(unknown))}"})
            if sum(mix.values()) != n:
                raise serializers.ValidationError({"difficulty_mix": f"Сумма должна быть равна количеству вопросов ({n})."})
        else:
            base, rem = divmod(n, 4)
            attrs["difficulty_mix"] = {d: base + (1 if i < rem else 0) for i, d in enumerate(DIFFICULTIES)}
        attrs["kinds"] = list(dict.fromkeys(attrs["kinds"]))
        attrs["thinking_types"] = list(dict.fromkeys(attrs.get("thinking_types") or THINKING))
        return attrs


def build_blueprint(params: dict) -> list[dict]:
    """Shared structure of every variant: kind, difficulty, thinking, topic, points per question slot."""
    difficulties = [d for d in DIFFICULTIES for _ in range(params["difficulty_mix"].get(d, 0))]
    kinds, thinking = params["kinds"], params["thinking_types"]
    topics = params.get("topics") or [params["topic"]]
    out = []
    for i, diff in enumerate(difficulties):
        out.append({
            "kind": kinds[i % len(kinds)],
            "difficulty": diff,
            # offset by difficulty index so every difficulty meets every thinking type
            "thinking": thinking[(i + DIFFICULTIES.index(diff)) % len(thinking)],
            "topic": topics[i % len(topics)],
            "points": POINTS[diff],
        })
    return out


def validate_test_content(content: dict) -> None:
    if not isinstance(content, dict) or content.get("type") != "test":
        raise ValidationError("Содержимое теста должно иметь type=test.")
    variants = content.get("variants")
    if not isinstance(variants, list) or not 1 <= len(variants) <= 4:
        raise ValidationError("Тест должен содержать от 1 до 4 вариантов.")
    for v in variants:
        qs = v.get("questions") if isinstance(v, dict) else None
        if not isinstance(qs, list) or not qs:
            raise ValidationError("В каждом варианте должны быть вопросы.")
        for q in qs:
            if not isinstance(q, dict) or q.get("kind") not in KINDS or not q.get("id"):
                raise ValidationError("Неверный формат вопроса.")
            if q.get("difficulty") not in DIFFICULTIES or q.get("thinking") not in THINKING:
                raise ValidationError("Неверная сложность или тип мышления.")
            if not isinstance(q.get("points"), int) or q["points"] < 0:
                raise ValidationError("Баллы должны быть неотрицательным целым числом.")


def postprocess(gt, result, params, ctx):
    content = result["content"]
    try:
        validate_test_content(content)
    except ValidationError as e:
        raise registry.InvalidResult(str(e)) from e
    return {"content": content, "meta": {}}


register_validator("test", validate_test_content)
registry.register(
    registry.GeneratorType(
        code="test", doc_type="test", params_serializer=TestParams,
        build_title=lambda prm, lang: t(lang, f"Тест: {prm['topic']} ({prm['grade']}-класс)", f"Тест: {prm['topic']} ({prm['grade']} класс)"),
        prompt_version="test-v1", postprocess=postprocess,
    )
)
register_template("test", template.generate)

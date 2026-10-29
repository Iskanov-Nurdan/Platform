"""Экзаменационные материалы (ТЗ §11)."""
from rest_framework import serializers

from ai.registry import register_template
from ai.templates import exam as template
from ai.templates.common import t

from .. import registry

LEVELS = ["basic", "medium", "advanced"]


class ExamParams(serializers.Serializer):
    subject = serializers.CharField(max_length=100, label="Предмет")
    grade = serializers.CharField(max_length=30, label="Класс / курс")
    topics = serializers.ListField(child=serializers.CharField(max_length=200), min_length=1, max_length=30, label="Темы")
    tickets_count = serializers.IntegerField(min_value=1, max_value=60, default=10, label="Количество билетов")
    questions_per_ticket = serializers.IntegerField(min_value=1, max_value=5, default=3, label="Вопросов в билете")
    difficulty_levels = serializers.ListField(child=serializers.ChoiceField(choices=LEVELS), required=False, default=list, label="Уровни сложности")
    distribution = serializers.ChoiceField(choices=["balanced", "random"], default="balanced", label="Распределение")
    include_answers = serializers.BooleanField(default=True, label="Эталонные ответы")

    def validate(self, attrs):
        attrs["topics"] = [x.strip() for x in attrs["topics"] if x.strip()]
        if not attrs["topics"]:
            raise serializers.ValidationError({"topics": "Укажите хотя бы одну тему."})
        attrs["difficulty_levels"] = [lv for lv in LEVELS if lv in (attrs.get("difficulty_levels") or LEVELS)]
        return attrs


registry.register(registry.GeneratorType(
    code="exam", doc_type="exam", params_serializer=ExamParams,
    build_title=lambda p, lang: t(lang, f"Экзамен билеттери: {p['subject']}, {p['grade']}", f"Экзаменационные билеты: {p['subject']}, {p['grade']}"),
    prompt_version="exam-v1",
))
register_template("exam", template.generate)

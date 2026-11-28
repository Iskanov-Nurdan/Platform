"""Конструктор планов уроков — 4 педагогические модели (ТЗ §8)."""
from rest_framework import serializers

from ai.registry import register_template
from ai.templates import lesson_plan as template
from ai.templates.common import t
from lesson_plans.models import LessonModel

from .. import registry

LEVEL_CHOICES = ["low", "medium", "high"]


class LessonPlanParams(serializers.Serializer):
    subject = serializers.CharField(max_length=100, label="Предмет")
    grade = serializers.CharField(max_length=30, label="Класс")
    topic = serializers.CharField(max_length=200, label="Тема")
    duration_minutes = serializers.IntegerField(min_value=20, max_value=180, default=45, label="Продолжительность, мин")
    model = serializers.ChoiceField(choices=["classic", "5e", "levels", "3e"], label="Модель урока")
    lesson_type = serializers.CharField(max_length=100, required=False, allow_blank=True, label="Тип урока")
    goals = serializers.CharField(max_length=2000, required=False, allow_blank=True, label="Цели")
    results = serializers.CharField(max_length=2000, required=False, allow_blank=True, label="Ожидаемые результаты")
    competencies = serializers.CharField(max_length=2000, required=False, allow_blank=True, label="Предметные компетенции")
    quarter = serializers.IntegerField(min_value=1, max_value=4, required=False, label="Четверть")
    student_level = serializers.ChoiceField(choices=LEVEL_CHOICES, required=False, default="medium", label="Уровень подготовки учащихся")
    difficulty = serializers.ChoiceField(choices=LEVEL_CHOICES, required=False, label="Сложность (синоним уровня)")
    resources = serializers.CharField(max_length=1000, required=False, allow_blank=True, label="Ресурсы")
    assessment_methods = serializers.CharField(max_length=1000, required=False, allow_blank=True, label="Способы оценивания")
    stage_order = serializers.ListField(child=serializers.CharField(max_length=32), required=False, default=list, label="Порядок этапов")

    def validate(self, attrs):
        m = LessonModel.objects.filter(code=attrs["model"], is_active=True).first()
        if m is None:
            raise serializers.ValidationError({"model": "Эта модель урока сейчас недоступна."})
        if attrs.get("difficulty"):
            attrs["student_level"] = attrs.pop("difficulty")
        order = attrs.get("stage_order") or []
        if order:
            if attrs["model"] != "classic":
                raise serializers.ValidationError({"stage_order": "Порядок этапов меняется только в классической модели."})
            keys = [s["key"] for s in m.stages]
            if sorted(order) != sorted(keys):
                raise serializers.ValidationError({"stage_order": f"Нужно перечислить все этапы: {', '.join(keys)}"})
        return attrs


MODEL_NAMES = {"classic": ("классикалык", "классическая"), "5e": ("5E", "5E"), "levels": ("деңгээлдик", "уровневая"), "3e": ("3E", "3E")}

registry.register(
    registry.GeneratorType(
        code="lesson_plan", doc_type="lesson_plan", params_serializer=LessonPlanParams,
        build_title=lambda prm, lang: t(lang, f"Сабактын планы: {prm['topic']} ({prm['grade']}-класс, {MODEL_NAMES[prm['model']][0]})",
                                        f"План урока: {prm['topic']} ({prm['grade']} класс, {MODEL_NAMES[prm['model']][1]})"),
        prompt_version="lesson-plan-v1",
    )
)
register_template("lesson_plan", template.generate)

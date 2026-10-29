"""Силлабус (ТЗ §7.3)."""
from rest_framework import serializers

from ai.registry import register_template
from ai.templates import syllabus as template
from ai.templates.common import t

from .. import registry


class SyllabusParams(serializers.Serializer):
    discipline = serializers.CharField(max_length=150, label="Название дисциплины")
    program = serializers.CharField(max_length=200, label="Образовательная программа")
    semester = serializers.CharField(max_length=20, label="Семестр")
    teacher = serializers.CharField(max_length=150, label="Преподаватель")
    credits = serializers.IntegerField(min_value=1, max_value=30, label="Кредиты")
    hours = serializers.IntegerField(min_value=1, max_value=1000, label="Часы")
    schedule_weeks = serializers.IntegerField(min_value=1, max_value=20, label="Недель в календаре")
    goals = serializers.CharField(max_length=2000, required=False, allow_blank=True, label="Цели и результаты обучения")
    content = serializers.CharField(max_length=5000, required=False, allow_blank=True, label="Содержание дисциплины")
    self_study = serializers.CharField(max_length=2000, required=False, allow_blank=True, label="Самостоятельная работа")
    grading = serializers.CharField(max_length=2000, required=False, allow_blank=True, label="Система оценивания")
    rules = serializers.CharField(max_length=2000, required=False, allow_blank=True, label="Правила курса")
    literature = serializers.CharField(max_length=3000, required=False, allow_blank=True, label="Литература")
    institution_template = serializers.CharField(max_length=500, required=False, allow_blank=True, label="Шапка учебного заведения")


registry.register(
    registry.GeneratorType(
        code="syllabus", doc_type="syllabus", params_serializer=SyllabusParams,
        build_title=lambda prm, lang: t(lang, f"Силлабус: {prm['discipline']}, {prm['semester']}-семестр", f"Силлабус: {prm['discipline']}, {prm['semester']} семестр"),
        prompt_version="syllabus-v1",
    )
)
register_template("syllabus", template.generate)

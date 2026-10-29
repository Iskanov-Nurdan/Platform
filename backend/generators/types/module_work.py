"""Модульные вопросы и работы (ТЗ §11)."""
from rest_framework import serializers

from ai.registry import register_template
from ai.templates import module_work as template
from ai.templates.common import t

from .. import registry


class ModuleParams(serializers.Serializer):
    subject = serializers.CharField(max_length=100, label="Предмет")
    grade = serializers.CharField(max_length=30, label="Класс / курс")
    module_title = serializers.CharField(max_length=200, label="Модуль")
    topics = serializers.ListField(child=serializers.CharField(max_length=200), min_length=1, max_length=20, label="Темы")
    part = serializers.ChoiceField(choices=["theory", "practice", "complex"], default="complex", label="Раздел")
    variants = serializers.IntegerField(min_value=1, max_value=3, default=3, label="Вариантов")
    tasks_per_variant = serializers.IntegerField(min_value=3, max_value=15, default=6, label="Заданий в варианте")


registry.register(registry.GeneratorType(
    code="module_work", doc_type="module_work", params_serializer=ModuleParams,
    build_title=lambda p, lang: t(lang, f"Модулдук иш: {p['module_title']}", f"Модульная работа: {p['module_title']}"),
    prompt_version="module-v1",
))
register_template("module_work", template.generate)

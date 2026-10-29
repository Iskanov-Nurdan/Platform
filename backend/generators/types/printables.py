"""Рабочие листы и карточки (ТЗ §12)."""
from rest_framework import serializers

from ai.registry import register_template
from ai.templates import printables as template
from ai.templates.common import t

from .. import registry

WORKSHEET_KINDS = ["consolidation", "review", "independent", "practice", "research", "group", "self_assessment", "reflection"]
CARD_KINDS = ["questions", "tasks", "terms", "matching", "oral", "group", "leveled"]


class WorksheetParams(serializers.Serializer):
    subject = serializers.CharField(max_length=100, label="Предмет")
    grade = serializers.CharField(max_length=30, label="Класс")
    topic = serializers.CharField(max_length=200, label="Тема")
    kind = serializers.ChoiceField(choices=WORKSHEET_KINDS, default="consolidation", label="Вид листа")
    tasks_count = serializers.IntegerField(min_value=3, max_value=20, default=6, label="Количество заданий")
    with_answers = serializers.BooleanField(default=True, label="Ответы для учителя")


class CardsParams(serializers.Serializer):
    subject = serializers.CharField(max_length=100, label="Предмет")
    grade = serializers.CharField(max_length=30, label="Класс")
    topic = serializers.CharField(max_length=200, label="Тема")
    kind = serializers.ChoiceField(choices=CARD_KINDS, default="questions", label="Вид карточек")
    count = serializers.IntegerField(min_value=4, max_value=48, default=12, label="Количество карточек")


registry.register(registry.GeneratorType(
    code="worksheet", doc_type="worksheet", params_serializer=WorksheetParams, prompt_version="worksheet-v1",
    build_title=lambda p, lang: t(lang, f"Жумушчу барак: {p['topic']}", f"Рабочий лист: {p['topic']}"),
))
registry.register(registry.GeneratorType(
    code="cards", doc_type="cards", params_serializer=CardsParams, prompt_version="cards-v1",
    build_title=lambda p, lang: t(lang, f"Карточкалар: {p['topic']}", f"Карточки: {p['topic']}"),
))
register_template("worksheet", template.worksheet)
register_template("cards", template.cards)

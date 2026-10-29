"""Помощь студентам (ТЗ §15): конспект, реферат, СРС, деловые документы, выступление."""
from rest_framework import serializers

from ai.registry import register_template
from ai.templates import business_docs, student
from ai.templates.common import t

from .. import registry
from .common import SourceSerializer

SUMMARY_MODES = ["brief", "detailed", "theses", "plan", "definitions", "oral", "by_sections"]


class SummaryParams(SourceSerializer):
    mode = serializers.ChoiceField(choices=SUMMARY_MODES, default="brief", label="Режим")
    title = serializers.CharField(max_length=200, required=False, allow_blank=True, label="Название")


class ReferatParams(serializers.Serializer):
    topic = serializers.CharField(max_length=200, label="Тема")
    subject = serializers.CharField(max_length=100, label="Дисциплина")
    author = serializers.CharField(max_length=150, required=False, allow_blank=True, label="Автор")
    institution = serializers.CharField(max_length=200, required=False, allow_blank=True, label="Учебное заведение")
    pages = serializers.IntegerField(min_value=5, max_value=40, default=12, label="Объём, страниц")
    sources = serializers.ListField(child=serializers.CharField(max_length=300), required=False, default=list, max_length=40, label="Источники")


class SrsParams(serializers.Serializer):
    topic = serializers.CharField(max_length=200, label="Тема")
    subject = serializers.CharField(max_length=100, label="Дисциплина")
    requirements = serializers.CharField(max_length=3000, required=False, allow_blank=True, label="Требования учебного заведения")
    sources = serializers.ListField(child=serializers.CharField(max_length=300), required=False, default=list, max_length=40, label="Источники")


class BusinessParams(serializers.Serializer):
    template = serializers.ChoiceField(choices=list(business_docs.TEMPLATES), label="Шаблон")
    fields = serializers.DictField(child=serializers.CharField(max_length=3000, allow_blank=True), required=False, default=dict, label="Поля")

    def validate(self, attrs):
        tpl = business_docs.TEMPLATES[attrs["template"]]
        missing = [f["name"] for f in tpl["fields"] if f.get("required") and not (attrs["fields"].get(f["name"]) or "").strip()]
        if missing:
            raise serializers.ValidationError({"fields": {m: "Обязательное поле" for m in missing}})
        return attrs


class SpeechParams(serializers.Serializer):
    topic = serializers.CharField(max_length=200, label="Тема")
    duration_minutes = serializers.IntegerField(min_value=1, max_value=60, default=7, label="Длительность, мин")
    audience = serializers.CharField(max_length=150, required=False, allow_blank=True, label="Аудитория")
    kind = serializers.ChoiceField(choices=["report", "defense", "speech"], default="report", label="Вид выступления")


TYPES = [
    ("summary", SummaryParams, lambda p, lang: p.get("title") or t(lang, "Конспект", "Конспект"), student.summary),
    ("referat", ReferatParams, lambda p, lang: t(lang, f"Реферат: {p['topic']}", f"Реферат: {p['topic']}"), student.referat),
    ("srs", SrsParams, lambda p, lang: t(lang, f"СӨАИ: {p['topic']}", f"СРС: {p['topic']}"), student.srs),
    ("business_doc", BusinessParams, lambda p, lang: business_docs.title(p["template"], lang), business_docs.generate),
    ("speech", SpeechParams, lambda p, lang: t(lang, f"Сөз сүйлөө: {p['topic']}", f"Выступление: {p['topic']}"), student.speech),
]

for code, params, title, tpl in TYPES:
    registry.register(registry.GeneratorType(code=code, doc_type=code, params_serializer=params, build_title=title, prompt_version=f"{code}-v1"))
    register_template(code, tpl)

"""Учебно-методический комплекс (ТЗ §7.2)."""
from rest_framework import serializers

from ai.registry import register_template
from ai.templates import umk as template
from ai.templates.common import t

from .. import registry

UMK_SECTIONS = [
    "title_page", "explanatory_note", "goals", "outcomes", "thematic_plan", "methodical",
    "lectures", "practice", "self_study", "assessment", "literature", "appendix",
]


class UmkParams(serializers.Serializer):
    discipline = serializers.CharField(max_length=150, label="Дисциплина")
    audience = serializers.CharField(max_length=100, label="Класс / курс")
    hours = serializers.IntegerField(min_value=1, max_value=1000, label="Часы")
    sections = serializers.ListField(
        child=serializers.ChoiceField(choices=UMK_SECTIONS), required=False, default=list, label="Разделы"
    )
    author = serializers.CharField(max_length=150, required=False, allow_blank=True, label="Автор")
    institution = serializers.CharField(max_length=200, required=False, allow_blank=True, label="Учебное заведение")

    def validate_sections(self, v):
        chosen = set(v) or set(UMK_SECTIONS)
        return [s for s in UMK_SECTIONS if s in chosen]


registry.register(
    registry.GeneratorType(
        code="umk", doc_type="umk", params_serializer=UmkParams,
        build_title=lambda prm, lang: t(lang, f"ОУК: {prm['discipline']} ({prm['audience']})", f"УМК: {prm['discipline']} ({prm['audience']})"),
        prompt_version="umk-v1",
    )
)
register_template("umk", template.generate)

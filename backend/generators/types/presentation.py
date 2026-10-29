"""Генератор презентаций — 3 стиля (ТЗ §9)."""
import uuid

from rest_framework import serializers
from rest_framework.exceptions import ValidationError

from ai.registry import register_template
from ai.templates import presentation as template
from ai.templates.common import t
from documents.validators import register as register_validator

from .. import registry

STYLES = ["simple", "medium", "creative"]
COLOR_SCHEMES = ["blue", "green", "orange", "purple"]
LAYOUTS = {"title", "bullets", "two_column", "table", "quote", "section"}


class PresentationParams(serializers.Serializer):
    topic = serializers.CharField(max_length=200, label="Тема")
    subject = serializers.CharField(max_length=100, label="Предмет")
    audience = serializers.CharField(max_length=100, label="Аудитория")
    goal = serializers.CharField(max_length=500, required=False, allow_blank=True, label="Цель")
    slides_count = serializers.IntegerField(min_value=5, max_value=30, default=10, label="Количество слайдов")
    style = serializers.ChoiceField(choices=STYLES, default="simple", label="Стиль")
    color_scheme = serializers.ChoiceField(choices=COLOR_SCHEMES, default="blue", label="Цветовая схема")
    speaker_notes = serializers.BooleanField(default=False, label="Заметки докладчика")


def validate_presentation(content: dict) -> None:
    if not isinstance(content, dict) or content.get("type") != "presentation":
        raise ValidationError("Содержимое презентации должно иметь type=presentation.")
    if content.get("style") not in STYLES or content.get("color_scheme") not in COLOR_SCHEMES:
        raise ValidationError("Недопустимый стиль или цветовая схема.")
    slides = content.get("slides")
    if not isinstance(slides, list) or not slides or len(slides) > 60:
        raise ValidationError("Презентация должна содержать от 1 до 60 слайдов.")
    for s in slides:
        if not isinstance(s, dict) or not s.get("id") or s.get("layout") not in LAYOUTS:
            raise ValidationError("У каждого слайда должны быть id и допустимый layout.")
        if not isinstance(s.get("title", ""), str) or not isinstance(s.get("bullets", []), list) or not isinstance(s.get("notes", ""), str):
            raise ValidationError("Неверный формат слайда.")
        tbl = s.get("table")
        if tbl is not None and (not isinstance(tbl, dict) or not isinstance(tbl.get("header"), list) or not isinstance(tbl.get("rows"), list)):
            raise ValidationError("Неверный формат таблицы на слайде.")


def postprocess(gt, result, params, ctx):
    content = result["content"]
    for s in content["slides"]:
        s.setdefault("id", str(uuid.uuid4()))
    section, previous = ctx.get("section"), ctx.get("previous")
    if section and previous:
        slides = previous["slides"]
        idx = next((i for i, s in enumerate(slides) if s["id"] == section), None)
        if idx is None:
            raise registry.InvalidResult(f"slide {section!r} not found")
        new_slides = content["slides"]
        replacement = {**new_slides[min(idx, len(new_slides) - 1)], "id": section}
        content = {**previous, "slides": slides[:idx] + [replacement] + slides[idx + 1 :]}
    try:
        validate_presentation(content)
    except ValidationError as e:
        raise registry.InvalidResult(str(e)) from e
    return {"content": content, "meta": {}}


register_validator("presentation", validate_presentation)
registry.register(
    registry.GeneratorType(
        code="presentation", doc_type="presentation", params_serializer=PresentationParams,
        build_title=lambda prm, lang: t(lang, f"Презентация: {prm['topic']}", f"Презентация: {prm['topic']}"),
        prompt_version="presentation-v1", postprocess=postprocess,
    )
)
register_template("presentation", template.generate)

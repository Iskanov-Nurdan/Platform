"""Shared input block for generators that work on the user's own text (pasted or uploaded)."""
from rest_framework import serializers

MAX_SOURCE_CHARS = 200_000


class SourceSerializer(serializers.Serializer):
    source_text = serializers.CharField(max_length=MAX_SOURCE_CHARS, required=False, allow_blank=True, label="Исходный текст")
    source_upload_id = serializers.UUIDField(required=False, allow_null=True, label="Загруженный файл")

    def validate(self, attrs):
        attrs = super().validate(attrs)
        attrs["source_text"] = resolve_source(attrs, self.context.get("user"))
        attrs.pop("source_upload_id", None)
        return attrs


def resolve_source(params: dict, user) -> str:
    text = (params.get("source_text") or "").strip()
    upload_id = params.get("source_upload_id")
    if upload_id:
        from uploads.models import Upload

        up = Upload.objects.filter(pk=upload_id, owner=user).first() if user else None
        if up is None:
            raise serializers.ValidationError({"source_upload_id": "Файл не найден."})
        text = up.text
    if len(text) < 40:
        raise serializers.ValidationError({"source_text": "Вставьте текст (от 40 символов) или загрузите файл."})
    if user is not None:
        from billing.services import effective_plan

        limit = effective_plan(user).max_input_chars
        if len(text) > limit:
            raise serializers.ValidationError({"source_text": f"Текст длиннее лимита тарифа ({limit} символов)."})
    return text[:MAX_SOURCE_CHARS]

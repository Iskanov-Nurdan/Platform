from rest_framework import serializers

from . import registry
from .models import GenerationJob


class JobCreateSerializer(serializers.Serializer):
    generator_type = serializers.CharField()
    language = serializers.ChoiceField(choices=["ky", "ru"])
    parameters = serializers.DictField()

    def validate_generator_type(self, value):
        try:
            registry.get(value)
        except KeyError:
            raise serializers.ValidationError("Неизвестный генератор.")
        return value

    def validate(self, attrs):
        gt = registry.get(attrs["generator_type"])
        ps = gt.params_serializer(data=attrs["parameters"], context=self.context)
        if not ps.is_valid():
            raise serializers.ValidationError({"parameters": ps.errors})
        attrs["parameters"] = _jsonable(ps.validated_data)
        return attrs


class RegenerateSerializer(serializers.Serializer):
    section = serializers.CharField(required=False, allow_blank=True, max_length=64)
    mode = serializers.ChoiceField(choices=["full", "shorter", "longer", "translate"], default="full")
    parameters = serializers.DictField(required=False)


def _jsonable(data):
    import datetime

    if isinstance(data, dict):
        return {k: _jsonable(v) for k, v in data.items()}
    if isinstance(data, (list, tuple, set)):
        return [_jsonable(v) for v in data]
    if isinstance(data, (datetime.date, datetime.datetime)):
        return data.isoformat()
    return data


class JobSerializer(serializers.ModelSerializer):
    document_id = serializers.UUIDField(read_only=True)

    class Meta:
        model = GenerationJob
        fields = [
            "id", "status", "generator_type", "language", "parameters", "document_id", "error_code",
            "error_message", "attempts", "created_at", "started_at", "finished_at",
        ]

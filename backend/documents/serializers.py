from rest_framework import serializers

from .models import Document, DocumentVersion, Folder
from .validators import validate_content


class FolderSerializer(serializers.ModelSerializer):
    class Meta:
        model = Folder
        fields = ["id", "name", "parent", "created_at"]
        read_only_fields = ["id", "created_at"]

    def validate_parent(self, value):
        if value and value.owner_id != self.context["request"].user.id:
            raise serializers.ValidationError("Папка не найдена.")
        return value


class PrintSettingsSerializer(serializers.Serializer):
    page = serializers.ChoiceField(choices=["A4", "A5"])
    per_sheet = serializers.ChoiceField(choices=[1, 2, 4, 6, 8])
    margins_mm = serializers.IntegerField(min_value=5, max_value=25)
    answers = serializers.BooleanField()


class DocumentListSerializer(serializers.ModelSerializer):
    class Meta:
        model = Document
        fields = ["id", "title", "doc_type", "language", "folder", "current_version", "created_at", "updated_at"]


class DocumentSerializer(serializers.ModelSerializer):
    note = serializers.CharField(write_only=True, required=False, allow_blank=True, max_length=255)
    autosave = serializers.BooleanField(write_only=True, required=False, default=False)
    meta_print = PrintSettingsSerializer(write_only=True, required=False)

    class Meta:
        model = Document
        fields = [
            "id", "title", "doc_type", "language", "folder", "content", "meta",
            "current_version", "source_job_id", "created_at", "updated_at", "note", "autosave", "meta_print",
        ]
        read_only_fields = ["id", "current_version", "source_job_id", "meta", "created_at", "updated_at"]

    def validate_folder(self, value):
        if value and value.owner_id != self.context["request"].user.id:
            raise serializers.ValidationError("Папка не найдена.")
        return value

    def validate(self, attrs):
        if "content" in attrs:
            doc_type = attrs.get("doc_type") or getattr(self.instance, "doc_type", "custom")
            validate_content(doc_type, attrs["content"])
        if self.instance and "doc_type" in attrs and attrs["doc_type"] != self.instance.doc_type:
            raise serializers.ValidationError({"doc_type": "Тип документа нельзя изменить."})
        return attrs


class VersionListSerializer(serializers.ModelSerializer):
    class Meta:
        model = DocumentVersion
        fields = ["number", "title", "note", "created_at"]


class VersionSerializer(serializers.ModelSerializer):
    class Meta:
        model = DocumentVersion
        fields = ["number", "title", "note", "content", "created_at"]

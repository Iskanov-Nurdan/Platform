from django.conf import settings
from django.db import models

from common.models import BaseModel

DOC_TYPES = [
    ("ktp", "КТП"),
    ("umk", "УМК"),
    ("syllabus", "Силлабус"),
    ("lesson_plan", "План урока"),
    ("presentation", "Презентация"),
    ("test", "Тест"),
    ("exam", "Экзаменационные билеты"),
    ("module_work", "Модульная работа"),
    ("worksheet", "Рабочий лист"),
    ("cards", "Карточки"),
    ("summary", "Конспект"),
    ("referat", "Реферат"),
    ("srs", "СРС"),
    ("business_doc", "Деловой документ"),
    ("speech", "Выступление"),
    ("custom", "Документ"),
]


class Folder(BaseModel):
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="folders")
    name = models.CharField("название", max_length=120)
    parent = models.ForeignKey("self", null=True, blank=True, on_delete=models.CASCADE, related_name="children")

    class Meta:
        verbose_name = "папка"
        verbose_name_plural = "папки"
        ordering = ["name"]

    def __str__(self):
        return self.name


class Document(BaseModel):
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="documents")
    folder = models.ForeignKey(Folder, null=True, blank=True, on_delete=models.SET_NULL, related_name="documents")
    title = models.CharField("название", max_length=255)
    doc_type = models.CharField("тип", max_length=32, choices=DOC_TYPES, default="custom")
    language = models.CharField("язык", max_length=2, default="ky")
    content = models.JSONField("содержимое", default=dict)
    meta = models.JSONField(default=dict, blank=True)
    source_job_id = models.UUIDField(null=True, blank=True)
    current_version = models.PositiveIntegerField(default=1)
    is_deleted = models.BooleanField(default=False)

    class Meta:
        verbose_name = "документ"
        verbose_name_plural = "документы"
        ordering = ["-updated_at"]
        indexes = [models.Index(fields=["owner", "is_deleted", "-updated_at"])]

    def __str__(self):
        return self.title


class DocumentVersion(BaseModel):
    document = models.ForeignKey(Document, on_delete=models.CASCADE, related_name="versions")
    number = models.PositiveIntegerField()
    title = models.CharField(max_length=255)
    content = models.JSONField()
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL)
    note = models.CharField(max_length=255, blank=True)

    class Meta:
        verbose_name = "версия документа"
        verbose_name_plural = "версии документов"
        ordering = ["-number"]
        constraints = [models.UniqueConstraint(fields=["document", "number"], name="uniq_doc_version")]


class Template(BaseModel):
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="templates")
    doc_type = models.CharField(max_length=32, choices=DOC_TYPES)
    title = models.CharField("название", max_length=255)
    content = models.JSONField()
    is_institution = models.BooleanField("шаблон учреждения (виден всем)", default=False)

    class Meta:
        verbose_name = "шаблон"
        verbose_name_plural = "шаблоны"
        ordering = ["title"]

    def __str__(self):
        return self.title


class GeneratorPreset(BaseModel):
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="generator_presets")
    generator_type = models.CharField(max_length=32)
    name = models.CharField(max_length=120)
    parameters = models.JSONField(default=dict)

    class Meta:
        ordering = ["name"]


class Favorite(BaseModel):
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="favorite_tools")
    generator_type = models.CharField(max_length=32)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["owner", "generator_type"], name="uniq_favorite")]


class Feedback(BaseModel):
    document = models.ForeignKey(Document, on_delete=models.CASCADE, related_name="feedback")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    rating = models.PositiveSmallIntegerField()
    comment = models.TextField(blank=True)

    class Meta:
        verbose_name = "оценка материала"
        verbose_name_plural = "оценки материалов"
        constraints = [models.UniqueConstraint(fields=["document", "user"], name="uniq_feedback")]

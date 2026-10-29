from django.conf import settings
from django.db import models

from common.models import BaseModel

STATUS_CHOICES = [
    ("draft", "Черновик"),
    ("queued", "В очереди"),
    ("processing", "Выполняется"),
    ("completed", "Завершена"),
    ("failed", "Ошибка"),
    ("cancelled", "Отменена"),
]


class GenerationJob(BaseModel):
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="generation_jobs")
    generator_type = models.CharField("генератор", max_length=32)
    language = models.CharField("язык", max_length=2)
    parameters = models.JSONField("параметры", default=dict)
    status = models.CharField("статус", max_length=16, choices=STATUS_CHOICES, default="queued")
    idempotency_key = models.CharField(max_length=64, null=True, blank=True)
    document = models.ForeignKey("documents.Document", null=True, blank=True, on_delete=models.SET_NULL)
    target_document = models.ForeignKey(
        "documents.Document", null=True, blank=True, on_delete=models.SET_NULL, related_name="regeneration_jobs"
    )
    section = models.CharField(max_length=64, blank=True)
    mode = models.CharField(max_length=16, default="full")
    parent_job = models.ForeignKey("self", null=True, blank=True, on_delete=models.SET_NULL)
    error_code = models.CharField(max_length=32, blank=True)
    error_message = models.TextField(blank=True)
    attempts = models.PositiveSmallIntegerField(default=0)
    provider = models.CharField(max_length=32, blank=True)
    prompt_version = models.CharField(max_length=32, blank=True)
    started_at = models.DateTimeField(null=True, blank=True)
    finished_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        verbose_name = "задача генерации"
        verbose_name_plural = "задачи генерации"
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["owner", "idempotency_key"], name="uniq_job_idempotency")
        ]
        indexes = [models.Index(fields=["owner", "-created_at"]), models.Index(fields=["status"])]

    def __str__(self):
        return f"{self.generator_type} {self.status}"

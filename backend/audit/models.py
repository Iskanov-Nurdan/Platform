from django.conf import settings
from django.db import models

from common.models import BaseModel


class AuditLog(BaseModel):
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, verbose_name="пользователь"
    )
    action = models.CharField("действие", max_length=64)
    target_type = models.CharField("тип объекта", max_length=64, blank=True)
    target_id = models.CharField("id объекта", max_length=64, blank=True)
    meta = models.JSONField("данные", default=dict, blank=True)
    ip = models.GenericIPAddressField(null=True, blank=True)

    class Meta:
        verbose_name = "запись аудита"
        verbose_name_plural = "журнал аудита"
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["action", "created_at"])]

    def __str__(self):
        return f"{self.created_at:%Y-%m-%d %H:%M} {self.action}"

from django.conf import settings
from django.db import models

from common.models import BaseModel


class SelfTestResult(BaseModel):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="self_test_results")
    test_code = models.CharField(max_length=20)
    answers = models.JSONField()
    scores = models.JSONField()

    class Meta:
        verbose_name = "результат самооценки"
        verbose_name_plural = "результаты самооценки"
        ordering = ["-created_at"]

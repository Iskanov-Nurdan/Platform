from django.conf import settings
from django.db import models

from common.models import BaseModel

CATEGORIES = [("sources", "Проверка источников"), ("manipulation", "Манипуляции"), ("fakes", "Фейки"),
              ("privacy", "Персональные данные"), ("ai_safety", "Безопасный ИИ"), ("other", "Другое")]
STATUSES = [("new", "Новое"), ("in_progress", "В работе"), ("answered", "Отвечено"), ("closed", "Закрыто")]


class ConsultationRequest(BaseModel):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="consultations")
    category = models.CharField("категория", max_length=20, choices=CATEGORIES)
    subject = models.CharField("тема", max_length=200)
    status = models.CharField("статус", max_length=12, choices=STATUSES, default="new")

    class Meta:
        verbose_name = "обращение"
        verbose_name_plural = "обращения"
        ordering = ["-updated_at"]

    def __str__(self):
        return self.subject


class ConsultationMessage(BaseModel):
    request = models.ForeignKey(ConsultationRequest, on_delete=models.CASCADE, related_name="messages")
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)
    body = models.TextField()
    is_staff = models.BooleanField(default=False)

    class Meta:
        ordering = ["created_at"]

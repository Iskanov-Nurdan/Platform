from django.conf import settings
from django.db import models

from common.models import BaseModel

STATUSES = [("pending", "На модерации"), ("approved", "Одобрено"), ("rejected", "Отклонено")]


class LibraryItem(BaseModel):
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="library_items")
    title = models.CharField("название", max_length=255)
    doc_type = models.CharField(max_length=32)
    language = models.CharField(max_length=2)
    subject = models.CharField("предмет", max_length=100, blank=True)
    grade = models.CharField("класс", max_length=30, blank=True)
    content = models.JSONField()
    status = models.CharField("статус", max_length=10, choices=STATUSES, default="pending")
    moderator = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    moderator_comment = models.TextField(blank=True)
    copies = models.PositiveIntegerField(default=0)

    class Meta:
        verbose_name = "материал библиотеки"
        verbose_name_plural = "библиотека"
        ordering = ["-created_at"]

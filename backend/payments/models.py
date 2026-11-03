from django.conf import settings
from django.db import models

from common.models import BaseModel

PURPOSES = [("plan_month", "Тариф на месяц"), ("plan_year", "Тариф на год"), ("course", "Курс"), ("seller_month", "Доступ продавца на месяц")]
STATUSES = [("pending", "Ожидает"), ("succeeded", "Оплачен"), ("failed", "Ошибка"), ("refunded", "Возврат")]


class Payment(BaseModel):
    # accounting records outlive the account: anonymized on user deletion
    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="payments")
    purpose = models.CharField("назначение", max_length=12, choices=PURPOSES)
    plan = models.ForeignKey("billing.Plan", null=True, blank=True, on_delete=models.PROTECT)
    course = models.ForeignKey("courses.Course", null=True, blank=True, on_delete=models.PROTECT)
    amount_som = models.PositiveIntegerField("сумма, сом")
    status = models.CharField("статус", max_length=10, choices=STATUSES, default="pending")
    provider = models.CharField(max_length=20, default="demo")
    provider_payment_id = models.CharField(max_length=100, blank=True)
    paid_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        verbose_name = "платёж"
        verbose_name_plural = "платежи"
        ordering = ["-created_at"]


class PaymentEvent(BaseModel):
    """Every provider notification that passed signature check; event_id uniqueness blocks replays."""

    provider = models.CharField(max_length=20)
    event_id = models.CharField(max_length=100)
    payload = models.JSONField()
    processed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "событие провайдера"
        verbose_name_plural = "события провайдера"
        constraints = [models.UniqueConstraint(fields=["provider", "event_id"], name="uniq_provider_event")]

from django.conf import settings
from django.db import models

from common.models import BaseModel

P0_GENERATORS = ["ktp", "umk", "syllabus", "lesson_plan", "presentation", "test"]
ALL_GENERATORS = P0_GENERATORS + [
    "exam", "module_work", "worksheet", "cards", "summary", "referat", "srs", "business_doc", "speech",
]


def default_generators():
    return list(ALL_GENERATORS)


class Plan(BaseModel):
    code = models.CharField("код", max_length=32, unique=True)
    name_ky = models.CharField("название (ky)", max_length=100)
    name_ru = models.CharField("название (ru)", max_length=100)
    monthly_generations = models.PositiveIntegerField("генераций в месяц")
    allowed_generators = models.JSONField("доступные генераторы", default=default_generators)
    price_som = models.PositiveIntegerField("цена, сом/мес", default=0)
    price_year_som = models.PositiveIntegerField("цена, сом/год", default=0)
    max_input_chars = models.PositiveIntegerField("макс. символов исходного текста", default=50_000)
    exports_per_month = models.PositiveIntegerField("экспортов в месяц", default=100)
    max_org_users = models.PositiveIntegerField("пользователей в организации", default=1)
    is_public = models.BooleanField("показывать на странице тарифов", default=True)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        verbose_name = "тариф"
        verbose_name_plural = "тарифы"
        ordering = ["order"]

    def __str__(self):
        return self.name_ru


class Subscription(BaseModel):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="subscription")
    plan = models.ForeignKey(Plan, on_delete=models.PROTECT, verbose_name="тариф")
    starts_at = models.DateTimeField(auto_now_add=True)
    ends_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        verbose_name = "подписка"
        verbose_name_plural = "подписки"

    def __str__(self):
        return f"{self.user} — {self.plan}"


class UsageLedger(BaseModel):
    KIND_CHOICES = [("charge", "Списание"), ("refund", "Возврат")]
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="usage")
    job_id = models.UUIDField()
    kind = models.CharField(max_length=8, choices=KIND_CHOICES)
    amount = models.SmallIntegerField()
    generator_type = models.CharField(max_length=32, blank=True)

    class Meta:
        verbose_name = "операция лимита"
        verbose_name_plural = "журнал лимитов"
        constraints = [models.UniqueConstraint(fields=["job_id", "kind"], name="uniq_usage_job_kind")]
        indexes = [models.Index(fields=["user", "created_at"])]

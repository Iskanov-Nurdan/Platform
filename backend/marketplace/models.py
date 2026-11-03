from django.conf import settings
from django.core.validators import MaxValueValidator
from django.db import models
from django.utils import timezone

from common.models import BaseModel


class MarketplaceSettings(BaseModel):
    """Single row: the platform's commission and the monthly fee a seller pays to sell."""

    commission_percent = models.PositiveSmallIntegerField("комиссия платформы, %", default=10, validators=[MaxValueValidator(90)])
    seller_fee_som = models.PositiveIntegerField("доступ продавца, сом/мес", default=300)

    class Meta:
        verbose_name = "настройки маркетплейса"
        verbose_name_plural = "настройки маркетплейса"

    @classmethod
    def get(cls) -> "MarketplaceSettings":
        obj = cls.objects.order_by("created_at").first()
        return obj or cls.objects.create()


class SellerSubscription(BaseModel):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="seller_subscription")
    ends_at = models.DateTimeField("оплачено до", null=True, blank=True)

    class Meta:
        verbose_name = "доступ продавца"
        verbose_name_plural = "доступы продавцов"

    @property
    def is_active(self) -> bool:
        return bool(self.ends_at and self.ends_at > timezone.now())


class Sale(BaseModel):
    """One sold course: how the buyer's money splits between the platform and the seller.

    The split is frozen at the moment of sale, so changing the commission later never rewrites history.
    """

    payment = models.OneToOneField("payments.Payment", on_delete=models.PROTECT, related_name="sale")
    course = models.ForeignKey("courses.Course", null=True, on_delete=models.SET_NULL, related_name="sales")
    course_title = models.CharField("курс", max_length=200)
    seller = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="sales")
    buyer = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="purchases")
    amount_som = models.PositiveIntegerField("цена, сом")
    commission_percent = models.PositiveSmallIntegerField("комиссия, %")
    commission_som = models.PositiveIntegerField("комиссия, сом")
    seller_amount_som = models.PositiveIntegerField("продавцу, сом")

    class Meta:
        verbose_name = "продажа"
        verbose_name_plural = "продажи"
        ordering = ["-created_at"]


class Payout(BaseModel):
    """Money the platform has transferred to a seller."""

    seller = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="payouts")
    amount_som = models.PositiveIntegerField("сумма, сом")
    note = models.CharField("комментарий", max_length=300, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="+")

    class Meta:
        verbose_name = "выплата продавцу"
        verbose_name_plural = "выплаты продавцам"
        ordering = ["-created_at"]


class Expense(BaseModel):
    """A platform expense the main admin records by hand (hosting, advertising, salaries...)."""

    title = models.CharField("статья", max_length=200)
    amount_som = models.PositiveIntegerField("сумма, сом")
    spent_on = models.DateField("дата", default=timezone.localdate)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="+")

    class Meta:
        verbose_name = "расход"
        verbose_name_plural = "расходы"
        ordering = ["-spent_on", "-created_at"]

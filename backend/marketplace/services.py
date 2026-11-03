from datetime import timedelta

from django.db.models import Sum
from django.utils import timezone

from notifications.services import notify

from .models import MarketplaceSettings, Payout, Sale, SellerSubscription

SELLER_PERIOD_DAYS = 30


def is_seller(user) -> bool:
    return bool(user and user.is_authenticated and user.has_role("seller"))


def seller_active(user) -> bool:
    sub = SellerSubscription.objects.filter(user=user).first()
    return bool(sub and sub.is_active)


def inactive_sellers():
    """Sellers whose access has lapsed: their courses leave the catalog until they pay again."""
    from accounts.models import User

    return User.objects.filter(roles__code="seller").exclude(seller_subscription__ends_at__gt=timezone.now())


def split(amount: int, percent: int) -> tuple[int, int]:
    """(commission, seller's share) in whole som; the seller gets the remainder so nothing is lost."""
    commission = (amount * percent + 50) // 100
    return commission, amount - commission


def extend_seller(payment) -> None:
    sub, _ = SellerSubscription.objects.select_for_update().get_or_create(user=payment.user)
    now = timezone.now()
    start = sub.ends_at if sub.ends_at and sub.ends_at > now else now
    sub.ends_at = start + timedelta(days=SELLER_PERIOD_DAYS)
    sub.save(update_fields=["ends_at", "updated_at"])
    notify(payment.user, "payment_succeeded", "Доступ продавца", f"до {timezone.localtime(sub.ends_at):%d.%m.%Y}", "/app/seller")


def record_sale(payment) -> Sale | None:
    """Called once when a course payment succeeds. Platform-owned courses are not marketplace sales."""
    course = payment.course
    seller = course.teacher
    if seller is None or not seller.has_role("seller"):
        return None
    percent = MarketplaceSettings.get().commission_percent
    commission, share = split(payment.amount_som, percent)
    sale, created = Sale.objects.get_or_create(
        payment=payment,
        defaults=dict(course=course, course_title=course.title_ru, seller=seller, buyer=payment.user, amount_som=payment.amount_som,
                      commission_percent=percent, commission_som=commission, seller_amount_som=share),
    )
    if created:
        notify(seller, "course_sold", f"Продажа: {course.title_ru}", f"+{share} сом", "/app/seller")
    return sale


def seller_balance(user) -> dict:
    earned = Sale.objects.filter(seller=user).aggregate(s=Sum("seller_amount_som"))["s"] or 0
    paid = Payout.objects.filter(seller=user).aggregate(s=Sum("amount_som"))["s"] or 0
    return {"earned_som": earned, "paid_out_som": paid, "balance_som": earned - paid}

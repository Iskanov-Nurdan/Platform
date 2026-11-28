import logging
from datetime import timedelta

from django.db import IntegrityError, transaction
from django.utils import timezone

from billing.models import Subscription
from billing.services import get_subscription
from notifications.services import notify

from .models import Payment, PaymentEvent
from .providers.base import ProviderEvent

log = logging.getLogger(__name__)
PERIOD_DAYS = {"plan_month": 30, "plan_year": 365}


def _activate(payment: Payment) -> None:
    if payment.purpose in PERIOD_DAYS:
        get_subscription(payment.user)  # ensure row exists and expiry is applied
        sub = Subscription.objects.select_for_update().get(user=payment.user)
        now = timezone.now()
        start = sub.ends_at if (sub.plan_id == payment.plan_id and sub.ends_at and sub.ends_at > now) else now
        sub.plan = payment.plan
        sub.ends_at = start + timedelta(days=PERIOD_DAYS[payment.purpose])
        sub.save(update_fields=["plan", "ends_at", "updated_at"])
        notify(payment.user, "payment_succeeded", f"Тариф {payment.plan.name_ru}", f"до {sub.ends_at:%d.%m.%Y}", "/app/payments")
    elif payment.purpose == "course":
        from courses.models import CourseAccess

        from marketplace.services import record_sale

        CourseAccess.objects.get_or_create(course=payment.course, user=payment.user, defaults={"source": "payment"})
        record_sale(payment)
        notify(payment.user, "payment_succeeded", payment.course.title_ru, "", f"/app/courses/{payment.course.slug}")
    elif payment.purpose == "seller_month":
        from marketplace.services import extend_seller

        extend_seller(payment)


def apply_event(provider: str, event: ProviderEvent) -> bool:
    """Apply a verified provider event exactly once. Returns False for a replay."""
    try:
        with transaction.atomic():
            PaymentEvent.objects.create(provider=provider, event_id=event.event_id, payload=event.raw)
            payment = Payment.objects.select_for_update(of=("self",)).select_related("plan", "course", "user").filter(pk=event.payment_id, provider=provider).first()
            if payment is None:
                log.warning("payment event for unknown payment %s", event.payment_id)
                return True
            if payment.status != "pending":
                return True  # a payment changes state only once
            if event.status == "succeeded":
                payment.status, payment.paid_at = "succeeded", timezone.now()
                payment.save(update_fields=["status", "paid_at", "updated_at"])
                _activate(payment)
            elif event.status == "failed":
                payment.status = "failed"
                payment.save(update_fields=["status", "updated_at"])
            return True
    except IntegrityError:
        return False

from django.db import IntegrityError, transaction
from django.db.models import Sum
from django.utils import timezone

from .models import Plan, Subscription, UsageLedger


class LimitExceeded(Exception):
    code = "limit_exceeded"


class GeneratorNotInPlan(Exception):
    code = "generator_not_in_plan"


def period_bounds(now=None):
    now = timezone.localtime(now or timezone.now())
    start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    end = (start.replace(year=start.year + 1, month=1) if start.month == 12 else start.replace(month=start.month + 1))
    return start, end


def get_subscription(user) -> Subscription:
    sub = Subscription.objects.select_related("plan").filter(user=user).first()
    if sub is None:
        sub = Subscription.objects.create(user=user, plan=Plan.objects.get(code="free"))
    elif sub.ends_at and sub.ends_at <= timezone.now() and sub.plan.code != "free":
        # paid period is over: back to the free plan
        sub.plan = Plan.objects.get(code="free")
        sub.ends_at = None
        sub.save(update_fields=["plan", "ends_at", "updated_at"])
    return sub


def effective_plan(user) -> Plan:
    return get_subscription(user).plan


def used(user) -> int:
    start, end = period_bounds()
    total = UsageLedger.objects.filter(user=user, created_at__gte=start, created_at__lt=end).aggregate(s=Sum("amount"))["s"]
    return max(total or 0, 0)


def remaining(user) -> int:
    return max(get_subscription(user).plan.monthly_generations - used(user), 0)


def charge(user, job_id, generator_type: str) -> None:
    with transaction.atomic():
        sub = Subscription.objects.select_for_update().select_related("plan").filter(user=user).first() or get_subscription(user)
        if UsageLedger.objects.filter(job_id=job_id, kind="charge").exists():
            return
        if generator_type not in sub.plan.allowed_generators:
            raise GeneratorNotInPlan()
        if used(user) >= sub.plan.monthly_generations:
            raise LimitExceeded()
        try:
            with transaction.atomic():
                UsageLedger.objects.create(user=user, job_id=job_id, kind="charge", amount=1, generator_type=generator_type)
        except IntegrityError:
            return


def refund(user, job_id) -> None:
    with transaction.atomic():
        charged = UsageLedger.objects.filter(job_id=job_id, kind="charge", user=user).first()
        if charged is None:
            return
        try:
            with transaction.atomic():
                UsageLedger.objects.create(
                    user=user, job_id=job_id, kind="refund", amount=-1, generator_type=charged.generator_type
                )
        except IntegrityError:
            return

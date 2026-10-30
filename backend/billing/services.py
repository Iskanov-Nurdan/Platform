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


def _org_membership(user):
    from organizations.models import Membership

    return Membership.objects.select_related("org__plan").filter(user=user).first()


def effective_plan(user) -> Plan:
    """Members of an organization use the organization's plan; everyone else their own subscription."""
    m = _org_membership(user)
    if m and m.org.plan:
        return m.org.plan
    return get_subscription(user).plan


def _pool(user) -> list:
    m = _org_membership(user)
    if m and m.org.plan:
        return list(m.org.memberships.values_list("user_id", flat=True))
    return [user.pk]


def used(user) -> int:
    start, end = period_bounds()
    total = UsageLedger.objects.filter(user_id__in=_pool(user), created_at__gte=start, created_at__lt=end).aggregate(s=Sum("amount"))["s"]
    return max(total or 0, 0)


def remaining(user) -> int:
    return max(effective_plan(user).monthly_generations - used(user), 0)


def charge(user, job_id, generator_type: str) -> None:
    with transaction.atomic():
        m = _org_membership(user)
        if m and m.org.plan:
            # the limit is a pool shared by all members: serialize on the organization row
            from organizations.models import Organization

            Organization.objects.select_for_update().get(pk=m.org_id)
        else:
            Subscription.objects.select_for_update().filter(user=user).first() or get_subscription(user)
        if UsageLedger.objects.filter(job_id=job_id, kind="charge").exists():
            return
        plan = effective_plan(user)
        if generator_type not in plan.allowed_generators:
            raise GeneratorNotInPlan()
        if used(user) >= plan.monthly_generations:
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

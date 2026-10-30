import secrets

from django.db import transaction
from django.db.models import Count
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from audit.services import client_ip, log_action
from billing.models import UsageLedger
from billing.services import period_bounds

from .models import Invite, Membership, Organization


def _membership(request, org_id, roles=("owner", "admin", "member")):
    m = Membership.objects.select_related("org").filter(user=request.user, org_id=org_id, role__in=roles).first()
    return m


def _org_out(org, role=None):
    return {"id": str(org.id), "name": org.name, "seats": org.seats, "members_count": org.memberships.count(),
            "plan_code": org.plan.code if org.plan else None, "role": role}


@api_view(["POST"])
def create_org(request):
    name = (request.data.get("name") or "").strip()
    if not name:
        return Response({"name": "Укажите название."}, status=400)
    if Membership.objects.filter(user=request.user).exists():
        return Response({"detail": "Вы уже состоите в организации."}, status=400)
    # the School plan is assigned by an administrator (contract) — creating an organization grants no paid limits
    with transaction.atomic():
        org = Organization.objects.create(name=name[:200], plan=None, seats=30)
        Membership.objects.create(org=org, user=request.user, role="owner")
    log_action(request.user, "org.create", target=org, ip=client_ip(request))
    return Response(_org_out(org, "owner"), status=status.HTTP_201_CREATED)


@api_view(["GET"])
def my_org(request):
    m = Membership.objects.select_related("org__plan").filter(user=request.user).first()
    return Response(_org_out(m.org, m.role) if m else None)


@api_view(["POST"])
def create_invite(request, pk):
    m = _membership(request, pk, ("owner", "admin"))
    if not m:
        return Response({"detail": "Приглашать могут только администраторы."}, status=403)
    email = (request.data.get("email") or "").strip().lower()
    if "@" not in email:
        return Response({"email": "Неверный email."}, status=400)
    pending = m.org.invites.filter(accepted_at__isnull=True).count()
    if m.org.memberships.count() + pending >= m.org.seats:
        return Response({"detail": "Свободных мест нет."}, status=400)
    inv = Invite.objects.create(org=m.org, email=email, code=secrets.token_urlsafe(16))
    log_action(request.user, "org.invite", target=m.org, meta={"email": email}, ip=client_ip(request))
    return Response({"code": inv.code, "email": inv.email, "link": f"/invite/{inv.code}"}, status=status.HTTP_201_CREATED)


@api_view(["POST"])
def accept_invite(request, code):
    inv = get_object_or_404(Invite.objects.select_related("org"), code=code, accepted_at__isnull=True)
    if inv.email.lower() != request.user.email.lower():
        return Response({"detail": "Приглашение выдано на другой email."}, status=403)
    if Membership.objects.filter(user=request.user).exists():
        return Response({"detail": "Вы уже состоите в организации."}, status=400)
    with transaction.atomic():
        Membership.objects.create(org=inv.org, user=request.user, role="member")
        inv.accepted_at = timezone.now()
        inv.save(update_fields=["accepted_at", "updated_at"])
    return Response(_org_out(inv.org, "member"))


@api_view(["GET"])
def members(request, pk):
    m = _membership(request, pk)
    if not m:
        return Response({"detail": "Нет доступа."}, status=403)
    return Response([{"user_id": str(x.user_id), "email": x.user.email, "full_name": x.user.profile.full_name, "role": x.role}
                     for x in m.org.memberships.select_related("user__profile")])


@api_view(["DELETE"])
def remove_member(request, pk, user_id):
    m = _membership(request, pk, ("owner", "admin"))
    if not m:
        return Response({"detail": "Нет доступа."}, status=403)
    target = get_object_or_404(Membership, org_id=pk, user_id=user_id)
    if target.role == "owner":
        return Response({"detail": "Владельца удалить нельзя."}, status=400)
    target.delete()
    return Response(status=204)


@api_view(["GET"])
def usage(request, pk):
    """Aggregated generation counts only — administrators never see members' documents."""
    m = _membership(request, pk, ("owner", "admin"))
    if not m:
        return Response({"detail": "Нет доступа."}, status=403)
    start, end = period_bounds()
    users = list(m.org.memberships.select_related("user__profile"))
    ledger = UsageLedger.objects.filter(user__in=[x.user for x in users], created_at__gte=start, created_at__lt=end)
    rows = []
    for x in users:
        mine = ledger.filter(user=x.user)
        by_type = {r["generator_type"]: r["n"] for r in mine.filter(kind="charge").values("generator_type").annotate(n=Count("id"))}
        refunds = {r["generator_type"]: r["n"] for r in mine.filter(kind="refund").values("generator_type").annotate(n=Count("id"))}
        by_type = {k: v - refunds.get(k, 0) for k, v in by_type.items() if v - refunds.get(k, 0) > 0}
        rows.append({"email": x.user.email, "full_name": x.user.profile.full_name, "role": x.role, "generations": sum(by_type.values()), "by_type": by_type})
    used = sum(r["generations"] for r in rows)
    return Response({"used": used, "limit": m.org.plan.monthly_generations if m.org.plan else None, "members": rows})

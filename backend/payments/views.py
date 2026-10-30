import json
import uuid

from django.conf import settings
from django.http import Http404
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from audit.services import client_ip, log_action
from billing.models import Plan

from .models import Payment
from .providers.base import InvalidSignature
from .providers.demo import get_provider, sign
from .services import apply_event


def _out(p: Payment) -> dict:
    return {"id": str(p.id), "purpose": p.purpose, "plan_code": p.plan.code if p.plan else None,
            "course_slug": p.course.slug if p.course else None, "amount_som": p.amount_som, "status": p.status,
            "created_at": p.created_at, "paid_at": p.paid_at,
            "title_ru": p.plan.name_ru if p.plan else (p.course.title_ru if p.course else ""),
            "title_ky": p.plan.name_ky if p.plan else (p.course.title_ky if p.course else "")}


@api_view(["POST"])
def checkout(request):
    purpose = request.data.get("purpose")
    plan = course = None
    if purpose in ("plan_month", "plan_year"):
        plan = Plan.objects.filter(code=request.data.get("plan_code"), is_public=True).first()
        amount = (plan.price_som if purpose == "plan_month" else plan.price_year_som) if plan else 0
    elif purpose == "course":
        from courses.models import Course

        course = Course.objects.filter(slug=request.data.get("course_slug"), access="paid", is_published=True).first()
        amount = course.price_som if course else 0
    else:
        return Response({"purpose": "plan_month, plan_year или course."}, status=400)
    if not amount:
        return Response({"detail": "Этот тариф или курс нельзя оплатить онлайн."}, status=400)
    provider = get_provider("demo")
    p = Payment.objects.create(user=request.user, purpose=purpose, plan=plan, course=course, amount_som=amount, provider=provider.name)
    log_action(request.user, "payment.checkout", target=p, meta={"amount": amount}, ip=client_ip(request))
    return Response({"payment_id": str(p.id), "checkout_url": provider.create_checkout(p)}, status=status.HTTP_201_CREATED)


@api_view(["GET"])
def payment_detail(request, pk):
    return Response(_out(get_object_or_404(Payment.objects.select_related("plan", "course"), pk=pk, user=request.user)))


@api_view(["GET"])
def payments(request):
    return Response([_out(p) for p in Payment.objects.filter(user=request.user).select_related("plan", "course")])


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def webhook(request, provider):
    if provider != "demo":
        raise Http404
    try:
        event = get_provider(provider).verify_webhook(request.body, request.headers)
    except InvalidSignature:
        return Response({"detail": "invalid signature"}, status=400)
    applied = apply_event(provider, event)
    return Response({"ok": True, "replay": not applied})


@api_view(["POST"])
def simulate(request, pk):
    """Demo checkout page: stands in for the provider and sends itself a signed notification."""
    if not getattr(settings, "PAYMENT_DEMO_ENABLED", False):
        raise Http404
    p = get_object_or_404(Payment, pk=pk, user=request.user, provider="demo")
    result = "succeeded" if request.data.get("result") == "success" else "failed"
    body = json.dumps({"event_id": f"demo-{uuid.uuid4()}", "payment_id": str(p.id), "status": result}).encode()
    event = get_provider("demo").verify_webhook(body, {"X-Signature": sign(body)})
    apply_event("demo", event)
    p.refresh_from_db()
    return Response(_out(p))

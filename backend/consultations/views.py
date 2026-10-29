from django.db import transaction
from django.http import Http404
from django.shortcuts import get_object_or_404
from rest_framework import serializers, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from notifications.services import notify

from .materials import MATERIALS
from .models import CATEGORIES, STATUSES, ConsultationMessage, ConsultationRequest

STAFF_ROLES = ("methodist", "admin", "owner")


def is_staff(user):
    return user.roles.filter(code__in=STAFF_ROLES).exists()


class CreateSerializer(serializers.Serializer):
    category = serializers.ChoiceField(choices=[c for c, _ in CATEGORIES])
    subject = serializers.CharField(max_length=200)
    body = serializers.CharField(max_length=5000)


def _out(c, with_messages=False):
    data = {"id": str(c.id), "category": c.category, "subject": c.subject, "status": c.status, "user_email": c.user.email,
            "created_at": c.created_at, "updated_at": c.updated_at}
    if with_messages:
        data["messages"] = [{"id": str(m.id), "body": m.body, "is_staff": m.is_staff, "created_at": m.created_at} for m in c.messages.all()]
    return data


def _visible(request, pk):
    c = get_object_or_404(ConsultationRequest.objects.select_related("user"), pk=pk)
    if c.user_id != request.user.id and not is_staff(request.user):
        raise Http404
    return c


@api_view(["GET", "POST"])
def consultations(request):
    if request.method == "GET":
        qs = ConsultationRequest.objects.select_related("user")
        if not is_staff(request.user):
            qs = qs.filter(user=request.user)
        return Response([_out(c) for c in qs])
    s = CreateSerializer(data=request.data)
    s.is_valid(raise_exception=True)
    with transaction.atomic():
        c = ConsultationRequest.objects.create(user=request.user, category=s.validated_data["category"], subject=s.validated_data["subject"])
        ConsultationMessage.objects.create(request=c, author=request.user, body=s.validated_data["body"])
    return Response(_out(c, True), status=status.HTTP_201_CREATED)


@api_view(["GET"])
def consultation_detail(request, pk):
    return Response(_out(_visible(request, pk), True))


@api_view(["POST"])
def add_message(request, pk):
    c = _visible(request, pk)
    if c.status == "closed":
        return Response({"detail": "Обращение закрыто."}, status=409)
    body = (request.data.get("body") or "").strip()
    if not body:
        return Response({"body": "Пустое сообщение."}, status=400)
    staff = is_staff(request.user) and c.user_id != request.user.id
    ConsultationMessage.objects.create(request=c, author=request.user, body=body[:5000], is_staff=staff)
    c.status = "answered" if staff else ("in_progress" if c.status == "answered" else c.status)
    c.save(update_fields=["status", "updated_at"])
    if staff:
        notify(c.user, "consultation_answered", f"Жооп / Ответ: {c.subject}", body[:200], f"/app/consultations/{c.id}")
    return Response(_out(c, True), status=status.HTTP_201_CREATED)


@api_view(["POST"])
def set_status(request, pk):
    c = _visible(request, pk)
    if not is_staff(request.user):
        return Response({"detail": "Только сотрудники меняют статус."}, status=403)
    st = request.data.get("status")
    if st not in dict(STATUSES):
        return Response({"status": "Неизвестный статус."}, status=400)
    c.status = st
    c.save(update_fields=["status", "updated_at"])
    return Response(_out(c, True))


@api_view(["GET"])
@permission_classes([AllowAny])
def materials(request):
    return Response(MATERIALS)

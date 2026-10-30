import logging
from datetime import timedelta

from django.conf import settings
from django.utils import timezone
from django.db import IntegrityError, transaction
from django.shortcuts import get_object_or_404
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action, api_view
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle

from audit.services import client_ip, log_action
from billing.services import GeneratorNotInPlan, LimitExceeded, charge, refund
from documents.models import Document

from . import registry
from .models import GenerationJob
from .serializers import JobCreateSerializer, JobSerializer, RegenerateSerializer
from .tasks import run_generation

log = logging.getLogger(__name__)

DOC_TYPE_TO_GENERATOR = {"ktp": "ktp", "umk": "umk", "syllabus": "syllabus", "lesson_plan": "lesson_plan",
                         "presentation": "presentation", "test": "test"}


class GenerationThrottle(ScopedRateThrottle):
    scope_attr = "throttle_scope"

    def allow_request(self, request, view):
        if request.method != "POST" or "generation" not in settings.REST_FRAMEWORK.get("DEFAULT_THROTTLE_RATES", {}):
            return True
        if not settings.REST_FRAMEWORK.get("DEFAULT_THROTTLE_CLASSES"):
            return True
        return super().allow_request(request, view)


class QueueUnavailable(Exception):
    code = "queue_unavailable"


class TooManyRunning(Exception):
    code = "too_many_running"


def _enqueue(user, *, generator_type, language, parameters, key=None, **extra):
    """Create a queued job and charge one unit atomically; returns (job, created)."""
    if key:
        existing = GenerationJob.objects.filter(owner=user, idempotency_key=key).first()
        if existing:
            return existing, False
    # jobs older than the task hard time limit are stuck, not running: they must not hold a slot forever
    fresh = timezone.now() - timedelta(minutes=5)
    running = GenerationJob.objects.filter(owner=user, status__in=["queued", "processing"], created_at__gte=fresh).count()
    if running >= settings.MAX_CONCURRENT_GENERATIONS:
        raise TooManyRunning()
    try:
        with transaction.atomic():
            job = GenerationJob.objects.create(
                owner=user, generator_type=generator_type, language=language, parameters=parameters,
                idempotency_key=key, status="queued", **extra,
            )
            charge(user, job.id, generator_type)
    except IntegrityError:
        return GenerationJob.objects.get(owner=user, idempotency_key=key), False
    try:
        run_generation.delay(str(job.id))
    except Exception as e:  # broker unavailable: do not leave a charged job stuck in the queue
        log.exception("could not enqueue generation %s", job.id)
        GenerationJob.objects.filter(pk=job.pk).update(status="failed", error_code="queue_unavailable", error_message=str(e)[:500])
        refund(user, job.id)
        raise QueueUnavailable() from e
    return job, True


def _limit_error(e):
    if isinstance(e, QueueUnavailable):
        return Response({"code": e.code, "detail": "Сервис генерации временно недоступен. Лимит не списан."}, status=503)
    if isinstance(e, TooManyRunning):
        return Response({"code": e.code, "detail": "Дождитесь завершения текущих генераций."}, status=429)
    code = 402 if isinstance(e, LimitExceeded) else 403
    return Response({"code": e.code, "detail": str(e) or e.code}, status=code)


class GenerationJobViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = JobSerializer
    throttle_scope = "generation"

    def get_throttles(self):
        return super().get_throttles() + ([GenerationThrottle()] if self.action == "create" else [])

    def get_queryset(self):
        return GenerationJob.objects.filter(owner=self.request.user)

    def create(self, request):
        s = JobCreateSerializer(data=request.data, context={"user": request.user})
        s.is_valid(raise_exception=True)
        key = (request.headers.get("Idempotency-Key") or "")[:64] or None
        try:
            job, created = _enqueue(request.user, key=key, **s.validated_data)
        except (LimitExceeded, GeneratorNotInPlan, TooManyRunning, QueueUnavailable) as e:
            return _limit_error(e)
        if created:
            log_action(request.user, "generation.create", target=job, meta={"type": job.generator_type}, ip=client_ip(request))
        job.refresh_from_db()
        return Response({"id": str(job.id), "status": job.status, "created_at": job.created_at}, status=status.HTTP_202_ACCEPTED)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        with transaction.atomic():
            job = get_object_or_404(GenerationJob.objects.select_for_update(), pk=pk, owner=request.user)
            if job.status != "queued":
                return Response({"detail": "Можно отменить только задачу в очереди."}, status=409)
            job.status = "cancelled"
            job.save(update_fields=["status", "updated_at"])
            refund(request.user, job.id)
        return Response(JobSerializer(job).data)


@api_view(["GET"])
def generators_list(request):
    return Response(
        [
            {"code": gt.code, "doc_type": gt.doc_type, "fields_schema": registry.fields_schema(gt.params_serializer)}
            for gt in registry.all_types()
        ]
    )


@api_view(["POST"])
def regenerate(request, pk):
    doc = get_object_or_404(Document, pk=pk, owner=request.user, is_deleted=False)
    s = RegenerateSerializer(data=request.data)
    s.is_valid(raise_exception=True)
    d = s.validated_data
    parent = None
    if doc.source_job_id:
        parent = GenerationJob.objects.filter(pk=doc.source_job_id, owner=request.user).first()
    generator_type = parent.generator_type if parent else DOC_TYPE_TO_GENERATOR.get(doc.doc_type)
    if not generator_type:
        return Response({"detail": "Этот документ нельзя перегенерировать."}, status=400)
    params = {**(parent.parameters if parent else {}), **d.get("parameters", {})}
    gt = registry.get(generator_type)
    ps = gt.params_serializer(data=params, context={"user": request.user})
    if not ps.is_valid():
        return Response({"parameters": ps.errors}, status=400)
    from .serializers import _jsonable

    language = ("ru" if doc.language == "ky" else "ky") if d["mode"] == "translate" else doc.language
    try:
        job, _ = _enqueue(
            request.user, generator_type=generator_type, language=language, parameters=_jsonable(ps.validated_data),
            target_document=doc, section=d.get("section") or "", mode=d["mode"], parent_job=parent,
        )
    except (LimitExceeded, GeneratorNotInPlan, TooManyRunning, QueueUnavailable) as e:
        return _limit_error(e)
    job.refresh_from_db()
    return Response({"id": str(job.id), "status": job.status, "created_at": job.created_at}, status=status.HTTP_202_ACCEPTED)


@api_view(["GET"])
def business_templates(request):
    from ai.templates.business_docs import catalog

    return Response(catalog())

from datetime import timedelta

from django.db.models import Count, DurationField, ExpressionWrapper, F
from django.db.models import Avg
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from accounts.models import User
from audit.models import AuditLog
from courses.models import Enrollment
from courses.services import progress
from documents.models import Feedback
from payments.models import Payment
from common.permissions import HasRole
from documents.models import Document
from generators.models import GenerationJob


@api_view(["GET"])
@permission_classes([HasRole("admin", "owner")])
def summary(request):
    jobs = GenerationJob.objects.all()
    total = jobs.count()
    completed = jobs.filter(status="completed").count()
    failed = jobs.filter(status="failed").count()
    finished = completed + failed
    avg = (
        jobs.filter(status="completed", started_at__isnull=False, finished_at__isnull=False)
        .annotate(d=ExpressionWrapper(F("finished_at") - F("started_at"), output_field=DurationField()))
        .aggregate(a=Avg("d"))["a"]
    )
    by_gen = dict(jobs.values_list("generator_type").annotate(c=Count("id")).values_list("generator_type", "c"))
    users_total = User.objects.count()
    now = timezone.now()
    activity = AuditLog.objects.filter(actor__isnull=False)
    active = lambda days: activity.filter(created_at__gte=now - timedelta(days=days)).values("actor").distinct().count()  # noqa: E731
    weeks: dict = {}
    for actor, created in activity.filter(created_at__gte=now - timedelta(days=28)).values_list("actor", "created_at"):
        weeks.setdefault(actor, set()).add(created.isocalendar()[:2])
    retention = round(sum(1 for w in weeks.values() if len(w) >= 2) / len(weeks), 3) if weeks else None
    paying = Payment.objects.filter(status="succeeded").values("user").distinct().count()
    enrollments = list(Enrollment.objects.select_related("course"))
    courses_completed = sum(1 for e in enrollments if progress(e) >= 100)
    time_to_doc = (
        jobs.filter(status="completed", finished_at__isnull=False)
        .annotate(d=ExpressionWrapper(F("finished_at") - F("created_at"), output_field=DurationField()))
        .aggregate(a=Avg("d"))["a"]
    )
    return Response({
        "users_total": users_total,
        "active_users_7d": active(7),
        "active_users_30d": active(30),
        "retention_2w": retention,
        "payment_conversion": round(paying / users_total, 3) if users_total else None,
        "course_completion_rate": round(courses_completed / len(enrollments), 3) if enrollments else None,
        "avg_rating": round(Feedback.objects.aggregate(a=Avg("rating"))["a"], 2) if Feedback.objects.exists() else None,
        "avg_time_to_document_seconds": round(time_to_doc.total_seconds(), 2) if time_to_doc is not None else None,
        "users_new_7d": User.objects.filter(created_at__gte=timezone.now() - timedelta(days=7)).count(),
        "jobs_total": total,
        "jobs_completed": completed,
        "jobs_failed": failed,
        "success_rate": round(completed / finished, 3) if finished else None,
        "avg_generation_seconds": round(avg.total_seconds(), 2) if avg is not None else None,
        "by_generator": by_gen,
        "documents_total": Document.objects.filter(is_deleted=False).count(),
    })


METRICS = {
    "registrations": (lambda: User.objects.all(), "created_at"),
    "generations": (lambda: GenerationJob.objects.all(), "created_at"),
    "payments": (lambda: Payment.objects.filter(status="succeeded"), "paid_at"),
}


@api_view(["GET"])
@permission_classes([HasRole("admin", "owner")])
def timeseries(request):
    metric = request.query_params.get("metric", "registrations")
    if metric not in METRICS:
        return Response({"metric": f"Одно из: {', '.join(METRICS)}"}, status=400)
    try:
        days = max(1, min(365, int(request.query_params.get("days", 30))))
    except ValueError:
        days = 30
    qs_fn, field = METRICS[metric]
    today = timezone.localdate()
    start = today - timedelta(days=days - 1)
    counts: dict = {}
    for dt in qs_fn().filter(**{f"{field}__date__gte": start}).values_list(field, flat=True):
        if dt:
            d = timezone.localtime(dt).date()
            counts[d] = counts.get(d, 0) + 1
    return Response([{"date": (start + timedelta(days=i)).isoformat(), "value": counts.get(start + timedelta(days=i), 0)} for i in range(days)])

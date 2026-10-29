from datetime import timedelta

from django.db.models import Count, DurationField, ExpressionWrapper, F
from django.db.models import Avg
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from accounts.models import User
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
    return Response({
        "users_total": User.objects.count(),
        "users_new_7d": User.objects.filter(created_at__gte=timezone.now() - timedelta(days=7)).count(),
        "jobs_total": total,
        "jobs_completed": completed,
        "jobs_failed": failed,
        "success_rate": round(completed / finished, 3) if finished else None,
        "avg_generation_seconds": round(avg.total_seconds(), 2) if avg is not None else None,
        "by_generator": by_gen,
        "documents_total": Document.objects.filter(is_deleted=False).count(),
    })

"""Apply data retention rules from accounts/policy.py (run daily, e.g. from cron)."""
from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from accounts.policy import RETENTION


class Command(BaseCommand):
    help = "Delete data past its retention period."

    def handle(self, *args, **options):
        from audit.models import AuditLog
        from documents.models import Document
        from generators.models import GenerationJob
        from notifications.models import Notification

        now = timezone.now()
        days = lambda key: now - timedelta(days=RETENTION[key])  # noqa: E731
        counts = {
            "documents": Document.objects.filter(is_deleted=True, updated_at__lt=days("deleted_documents_days")).delete()[0],
            "notifications": Notification.objects.filter(created_at__lt=days("notifications_days")).delete()[0],
            "audit": AuditLog.objects.filter(created_at__lt=days("audit_log_days")).delete()[0],
            "jobs": GenerationJob.objects.filter(created_at__lt=days("generation_jobs_days")).delete()[0],
        }
        self.stdout.write(", ".join(f"{k}: {v}" for k, v in counts.items()))

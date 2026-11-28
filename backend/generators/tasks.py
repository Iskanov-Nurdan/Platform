import logging
import time

from celery import shared_task
from celery.exceptions import SoftTimeLimitExceeded
from django.conf import settings
from django.db import transaction
from django.utils import timezone

from ai.base import GenerationRequest, ProviderError
from ai.registry import get_provider
from billing.services import refund
from documents.services import create_document, save_version
from notifications.services import notify

from . import registry
from .models import GenerationJob
from .registry import InvalidResult

log = logging.getLogger(__name__)
MAX_ATTEMPTS = 3


def _fail(job: GenerationJob, code: str, message: str) -> None:
    job.status = "failed"
    job.error_code = code
    job.error_message = message[:2000]
    job.finished_at = timezone.now()
    job.save()
    refund(job.owner, job.id)
    notify(job.owner, "generation_failed", "Генерация / Генерация: ката / ошибка", message[:200], f"/app/generators/{job.generator_type}")


@shared_task(soft_time_limit=120, time_limit=150)
def run_generation(job_id: str) -> None:
    with transaction.atomic():
        job = GenerationJob.objects.select_for_update(of=("self",)).select_related("owner", "target_document").get(pk=job_id)
        if job.status != "queued":
            return
        job.status = "processing"
        job.started_at = timezone.now()
        job.save(update_fields=["status", "started_at", "updated_at"])

    gt = registry.get(job.generator_type)
    provider = get_provider()
    target = job.target_document
    previous = target.content if target else None
    req = GenerationRequest(
        generator_type=job.generator_type,
        language=job.language,
        parameters=job.parameters,
        prompt_version=gt.prompt_version,
        section=job.section or None,
        previous=previous,
        mode=job.mode,
    )
    job.provider, job.prompt_version = provider.name, gt.prompt_version

    try:
        result = None
        while job.attempts < MAX_ATTEMPTS:
            job.attempts += 1
            job.save(update_fields=["attempts", "provider", "prompt_version", "updated_at"])
            try:
                result = provider.generate(req)
                break
            except ProviderError as e:
                if not e.retryable or job.attempts >= MAX_ATTEMPTS:
                    raise
                time.sleep(getattr(settings, "GENERATION_RETRY_BASE_SECONDS", 2) * 2 ** (job.attempts - 1))
        out = gt.postprocess(gt, result, job.parameters, {"section": req.section, "previous": previous})
    except ProviderError as e:
        log.warning("generation %s provider error: %s", job.id, e)
        return _fail(job, "provider_error", str(e))
    except InvalidResult as e:
        log.error("generation %s invalid result: %s", job.id, e)
        return _fail(job, "invalid_result", str(e))
    except SoftTimeLimitExceeded:
        return _fail(job, "timeout", "Generation timed out")
    except Exception as e:  # never leave a job stuck in processing
        log.exception("generation %s crashed", job.id)
        return _fail(job, "internal_error", str(e))

    try:
        _store_result(job, gt, target, out)
    except Exception as e:  # never leave a job stuck in processing with the unit charged
        log.exception("generation %s failed while saving", job.id)
        return _fail(job, "internal_error", str(e))


def _store_result(job, gt, target, out) -> None:
    with transaction.atomic():
        if target:
            if job.mode == "translate":
                target.language = job.language
                target.save(update_fields=["language", "updated_at"])
            if out["meta"]:
                target.meta = {**target.meta, **out["meta"]}
                target.save(update_fields=["meta", "updated_at"])
            save_version(target, out["content"], job.owner, note=f"regenerate:{job.mode}{':' + job.section if job.section else ''}")
            doc = target
        else:
            doc = create_document(
                job.owner, gt.doc_type, gt.build_title(job.parameters, job.language), job.language,
                out["content"], meta=out["meta"], source_job=job,
            )
        job.document = doc
        job.status = "completed"
        job.finished_at = timezone.now()
        job.save()
    notify(job.owner, "generation_completed", doc.title, "", f"/app/documents/{doc.id}")

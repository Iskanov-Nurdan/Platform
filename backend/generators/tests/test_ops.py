import os
import subprocess
import sys
from io import StringIO

import pytest
from django.core.management import call_command

from generators.models import GenerationJob

pytestmark = pytest.mark.django_db


def test_eval_command_passes_on_mock():
    out = StringIO()
    call_command("eval_generators", stdout=out)
    text = out.getvalue()
    assert "FAIL" not in text
    assert text.count("PASS") >= 28  # ≥2 scenarios × 14 generator types (ky + ru)


def test_eval_detects_a_broken_result(monkeypatch):
    from ai.registry import _templates

    original = _templates["lesson_plan"]
    monkeypatch.setitem(_templates, "lesson_plan", lambda req: {"content": {"type": "doc", "content": []}, "meta": {}})
    out = StringIO()
    with pytest.raises(SystemExit):
        call_command("eval_generators", "--only", "lesson_plan", stdout=out)
    assert "FAIL" in out.getvalue()
    _templates["lesson_plan"] = original


def test_concurrent_generation_limit_429(auth, user, settings):
    settings.MAX_CONCURRENT_GENERATIONS = 2
    for _ in range(2):
        GenerationJob.objects.create(owner=user, generator_type="echo", language="ky", status="processing")
    r = auth.post("/api/v1/generation-jobs/", {"generator_type": "echo", "language": "ky", "parameters": {"topic": "x"}}, format="json")
    assert r.status_code == 429
    assert r.json()["code"] == "too_many_running"


def test_security_settings_when_not_debug():
    env = {**os.environ, "DEBUG": "false", "SECRET_KEY": "x" * 50, "PAYMENT_DEMO_ENABLED": "false", "DJANGO_SETTINGS_MODULE": "config.settings"}
    code = ("import django;from django.conf import settings as s;django.setup();"
            "print(s.SECURE_SSL_REDIRECT, s.SESSION_COOKIE_SECURE, s.CSRF_COOKIE_SECURE, s.SECURE_HSTS_SECONDS > 0, s.SECURE_CONTENT_TYPE_NOSNIFF)")
    r = subprocess.run([sys.executable, "-c", code], env=env, capture_output=True, text=True, cwd=os.path.dirname(os.path.dirname(os.path.dirname(__file__))))
    assert r.stdout.strip() == "True True True True True", r.stderr


def test_insecure_secret_rejected_in_production():
    env = {**os.environ, "DEBUG": "false", "SECRET_KEY": "dev-insecure-secret-key-change-me", "DJANGO_SETTINGS_MODULE": "config.settings"}
    r = subprocess.run([sys.executable, "-c", "import django;django.setup()"], env=env, capture_output=True, text=True,
                       cwd=os.path.dirname(os.path.dirname(os.path.dirname(__file__))))
    assert r.returncode != 0 and "SECRET_KEY" in r.stderr


def test_stale_queued_jobs_do_not_block_new_generations(auth, user, settings):
    from datetime import timedelta

    from django.utils import timezone

    settings.MAX_CONCURRENT_GENERATIONS = 1
    j = GenerationJob.objects.create(owner=user, generator_type="echo", language="ky", status="queued")
    GenerationJob.objects.filter(pk=j.pk).update(created_at=timezone.now() - timedelta(minutes=15))
    r = auth.post("/api/v1/generation-jobs/", {"generator_type": "echo", "language": "ky", "parameters": {"topic": "x"}}, format="json")
    assert r.status_code == 202


def test_enqueue_failure_marks_job_failed_and_refunds(auth, user):
    from unittest import mock

    from billing.services import remaining

    with mock.patch("generators.views.run_generation.delay", side_effect=RuntimeError("broker down")):
        r = auth.post("/api/v1/generation-jobs/", {"generator_type": "echo", "language": "ky", "parameters": {"topic": "x"}}, format="json")
    assert r.status_code == 503
    job = GenerationJob.objects.get(owner=user)
    assert job.status == "failed" and job.error_code == "queue_unavailable"
    assert remaining(user) == 20

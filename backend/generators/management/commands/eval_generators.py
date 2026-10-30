"""Run reference scenarios through every generator in ky and ru and check the results (ТЗ §20.1)."""
import sys

from django.core.management.base import BaseCommand

from ai.base import GenerationRequest
from ai.registry import get_provider
from generators import registry
from generators.eval.scenarios import SCENARIOS, SOURCE_KY, common


class Command(BaseCommand):
    help = "Evaluate generators on reference scenarios; exits non-zero if any check fails."

    def add_arguments(self, parser):
        parser.add_argument("--only", help="generator code to evaluate")

    def handle(self, *args, **opts):
        from django.conf import settings

        settings.MOCK_AI_DELAY_SECONDS = 0
        provider = get_provider()
        failures = 0
        for code, params, check in SCENARIOS:
            if opts.get("only") and code != opts["only"]:
                continue
            gt = registry.get(code)
            for lang in ("ky", "ru"):
                p = dict(params)
                if code == "summary" and lang == "ky":
                    p["source_text"] = SOURCE_KY
                ser = gt.params_serializer(data=p, context={})
                if not ser.is_valid():
                    problems = [f"invalid params: {ser.errors}"]
                else:
                    from generators.serializers import _jsonable

                    clean = _jsonable(ser.validated_data)
                    try:
                        result = provider.generate(GenerationRequest(code, lang, clean, gt.prompt_version))
                        content = gt.postprocess(gt, result, clean, {})["content"]
                        problems = check(content, clean, lang)
                        if content.get("type") == "doc":
                            problems += common(content, clean, lang)
                    except Exception as e:  # a crash is a failed scenario, not a crashed run
                        problems = [f"error: {e}"]
                status = "PASS" if not problems else "FAIL"
                failures += bool(problems)
                self.stdout.write(f"{status}  {code:<13} {lang}  {'; '.join(problems)}")
        self.stdout.write(f"\n{failures} failed")
        if failures:
            sys.exit(1)

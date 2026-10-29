import time

from django.conf import settings

from .base import GenerationRequest, Provider, ProviderError
from .registry import get_template

FAIL_TOPIC = "__fail__"


class MockProvider(Provider):
    """Demo provider: builds plausible materials from ky/ru templates with the user's parameters."""

    name = "mock"

    def generate(self, req: GenerationRequest) -> dict:
        template = get_template(req.generator_type)
        if template is None:
            raise ProviderError(f"No template for {req.generator_type}", retryable=False)
        if req.parameters.get("topic") == FAIL_TOPIC:
            raise ProviderError("Simulated provider failure", retryable=False)
        if settings.MOCK_AI_DELAY_SECONDS:
            time.sleep(settings.MOCK_AI_DELAY_SECONDS)
        return template(req)

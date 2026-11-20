from typing import Callable

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured

from .base import GenerationRequest, Provider

_templates: dict[str, Callable[[GenerationRequest], dict]] = {}


def register_template(generator_type: str, fn: Callable[[GenerationRequest], dict]) -> None:
    _templates[generator_type] = fn


def get_template(generator_type: str) -> Callable[[GenerationRequest], dict] | None:
    return _templates.get(generator_type)


def get_provider() -> Provider:
    name = settings.AI_PROVIDER
    if name == "mock":
        from .mock import MockProvider

        return MockProvider()
    if name == "gemini":
        from .gemini import GeminiProvider

        return GeminiProvider()
    raise ImproperlyConfigured(f"Unknown AI_PROVIDER: {name!r}")

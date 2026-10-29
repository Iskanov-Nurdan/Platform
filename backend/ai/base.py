from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Literal


@dataclass(frozen=True)
class GenerationRequest:
    generator_type: str
    language: Literal["ky", "ru"]
    parameters: dict
    prompt_version: str
    section: str | None = None
    previous: dict | None = field(default=None, compare=False)
    mode: str = "full"


class ProviderError(Exception):
    def __init__(self, message: str, retryable: bool = False):
        super().__init__(message)
        self.retryable = retryable


class Provider(ABC):
    name: str = "base"

    @abstractmethod
    def generate(self, req: GenerationRequest) -> dict: ...

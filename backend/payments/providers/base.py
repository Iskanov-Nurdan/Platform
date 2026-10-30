from abc import ABC, abstractmethod
from dataclasses import dataclass


class InvalidSignature(Exception):
    pass


@dataclass
class ProviderEvent:
    event_id: str
    payment_id: str
    status: str  # "succeeded" | "failed"
    raw: dict


class PaymentProvider(ABC):
    name: str

    @abstractmethod
    def create_checkout(self, payment) -> str:
        """URL the user is sent to for paying."""

    @abstractmethod
    def verify_webhook(self, body: bytes, headers) -> ProviderEvent:
        """Parse a provider notification; raise InvalidSignature if it is not authentic."""

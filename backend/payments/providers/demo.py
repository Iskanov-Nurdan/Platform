"""Test provider: HMAC-SHA256 signed notifications. A real provider (Freedom Pay, MBank…) implements the same interface."""
import hashlib
import hmac
import json

from django.conf import settings

from .base import InvalidSignature, PaymentProvider, ProviderEvent


def sign(body: bytes) -> str:
    return hmac.new(settings.PAYMENT_DEMO_SECRET.encode(), body, hashlib.sha256).hexdigest()


class DemoProvider(PaymentProvider):
    name = "demo"

    def create_checkout(self, payment) -> str:
        return f"/pay/demo/{payment.id}"

    def verify_webhook(self, body: bytes, headers) -> ProviderEvent:
        given = headers.get("X-Signature", "")
        if not given or not hmac.compare_digest(given, sign(body)):
            raise InvalidSignature()
        try:
            data = json.loads(body)
            return ProviderEvent(str(data["event_id"]), str(data["payment_id"]), str(data["status"]), data)
        except (ValueError, KeyError, TypeError):
            raise InvalidSignature()


PROVIDERS = {"demo": DemoProvider}


def get_provider(name: str) -> PaymentProvider:
    return PROVIDERS[name]()

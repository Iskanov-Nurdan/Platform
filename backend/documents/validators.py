"""Content validators per doc_type. Other apps register validators for their own content shapes."""
import json
from typing import Callable

from rest_framework.exceptions import ValidationError

MAX_CONTENT_BYTES = 2 * 1024 * 1024
_validators: dict[str, Callable[[dict], None]] = {}


def register(doc_type: str, fn: Callable[[dict], None]) -> None:
    _validators[doc_type] = fn


def validate_prosemirror(content: dict) -> None:
    if not isinstance(content, dict) or content.get("type") != "doc" or not isinstance(content.get("content", []), list):
        raise ValidationError("Содержимое должно быть документом ProseMirror (type=doc).")


def validate_content(doc_type: str, content) -> None:
    if len(json.dumps(content, ensure_ascii=False).encode()) > MAX_CONTENT_BYTES:
        raise ValidationError("Документ слишком большой.")
    _validators.get(doc_type, validate_prosemirror)(content)

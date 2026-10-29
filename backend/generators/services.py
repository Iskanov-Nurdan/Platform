from ai.base import GenerationRequest
from ai.registry import get_template
from documents.services import create_document

from . import registry


def generate_sync(owner, generator_type: str, language: str, params: dict):
    """Build a document directly from the mock template (used for demo seeding, no limit charge)."""
    from .serializers import _jsonable

    gt = registry.get(generator_type)
    ps = gt.params_serializer(data=params, context={"user": owner})
    ps.is_valid(raise_exception=True)
    clean = _jsonable(ps.validated_data)
    req = GenerationRequest(generator_type, language, clean, gt.prompt_version)
    out = gt.postprocess(gt, get_template(generator_type)(req), clean, {})
    return create_document(owner, gt.doc_type, gt.build_title(clean, language), language, out["content"], meta=out["meta"])

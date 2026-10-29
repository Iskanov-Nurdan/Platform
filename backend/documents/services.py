from django.db import transaction
from django.db.models import Max

from .models import Document, DocumentVersion


@transaction.atomic
def save_version(doc: Document, content: dict, user, note: str = "") -> DocumentVersion | None:
    """Record `content` as a new version. An unversioned autosaved draft is snapshotted first so it is never lost."""
    doc = Document.objects.select_for_update().get(pk=doc.pk)
    latest = doc.versions.order_by("-number").first()
    # derive from stored versions, never from a possibly stale current_version
    number = doc.versions.aggregate(m=Max("number"))["m"] or 0
    if latest and doc.content != latest.content and doc.content != content:
        number += 1
        latest = DocumentVersion.objects.create(
            document=doc, number=number, title=doc.title, content=doc.content, created_by=user, note="autosave"
        )
    version = None
    if latest is None or content != latest.content:
        number += 1
        version = DocumentVersion.objects.create(
            document=doc, number=number, title=doc.title, content=content, created_by=user, note=note
        )
    Document.objects.filter(pk=doc.pk).update(content=content, current_version=number)
    return version


@transaction.atomic
def create_document(owner, doc_type, title, language, content, meta=None, source_job=None, folder=None) -> Document:
    doc = Document.objects.create(
        owner=owner,
        doc_type=doc_type,
        title=title[:255],
        language=language,
        content=content,
        meta=meta or {},
        source_job_id=getattr(source_job, "pk", source_job),
        folder=folder,
        current_version=1,
    )
    DocumentVersion.objects.create(document=doc, number=1, title=doc.title, content=content, created_by=owner)
    return doc

from django.db import transaction

from .models import Document, DocumentVersion


@transaction.atomic
def save_version(doc: Document, content: dict, user, note: str = "") -> DocumentVersion:
    doc = Document.objects.select_for_update().get(pk=doc.pk)
    number = doc.current_version + 1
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

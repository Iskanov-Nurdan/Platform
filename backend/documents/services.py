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


def _block_text(node: dict) -> str:
    out = []

    def walk(n):
        if isinstance(n, dict):
            if n.get("type") == "text":
                out.append(n.get("text", ""))
            for c in n.get("content", []) or []:
                walk(c)

    walk(node)
    return " ".join("".join(out).split())


def diff_versions(a: dict, b: dict) -> list[dict]:
    """Block-level diff of two ProseMirror documents (top-level nodes)."""
    from difflib import SequenceMatcher

    at = [_block_text(n) for n in (a.get("content") or [])]
    bt = [_block_text(n) for n in (b.get("content") or [])]
    out = []
    for op, i1, i2, j1, j2 in SequenceMatcher(a=at, b=bt, autojunk=False).get_opcodes():
        if op == "equal":
            out += [{"op": "same", "a_text": at[i], "b_text": at[i]} for i in range(i1, i2)]
        elif op == "replace":
            pairs = list(zip(range(i1, i2), range(j1, j2)))
            out += [{"op": "changed", "a_text": at[i], "b_text": bt[j]} for i, j in pairs]
            out += [{"op": "removed", "a_text": at[i], "b_text": ""} for i in range(i1 + len(pairs), i2)]
            out += [{"op": "added", "a_text": "", "b_text": bt[j]} for j in range(j1 + len(pairs), j2)]
        elif op == "delete":
            out += [{"op": "removed", "a_text": at[i], "b_text": ""} for i in range(i1, i2)]
        else:
            out += [{"op": "added", "a_text": "", "b_text": bt[j]} for j in range(j1, j2)]
    return out

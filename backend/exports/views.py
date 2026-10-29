from urllib.parse import quote

from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from rest_framework.decorators import api_view
from rest_framework.response import Response

from audit.services import client_ip, log_action
from documents.models import Document

from . import docx, pdf, pptx

MIME = {
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "pdf": "application/pdf",
    "pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
}


def _safe_name(title: str) -> str:
    cleaned = "".join(ch for ch in title if ch not in '\\/:*?"<>|\r\n').strip()
    return cleaned[:120] or "document"


@api_view(["GET"])
def export_document(request, pk):
    doc = get_object_or_404(Document, pk=pk, owner=request.user, is_deleted=False)
    fmt = request.query_params.get("format", "docx")
    answers = request.query_params.get("answers") in ("1", "true")
    if fmt not in MIME:
        return Response({"detail": "Формат должен быть docx, pdf или pptx."}, status=400)
    if fmt == "pptx" and doc.doc_type != "presentation":
        return Response({"detail": "PPTX доступен только для презентаций."}, status=400)
    if fmt == "docx":
        data = docx.render(doc, answers)
    elif fmt == "pdf":
        data = pdf.render(doc, answers)
    else:
        data = pptx.render(doc)
    log_action(request.user, "document.export", target=doc, meta={"format": fmt, "answers": answers}, ip=client_ip(request))
    resp = HttpResponse(data, content_type=MIME[fmt])
    resp["Content-Disposition"] = f"attachment; filename*=UTF-8''{quote(_safe_name(doc.title) + '.' + fmt)}"
    return resp

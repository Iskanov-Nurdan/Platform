from urllib.parse import quote

from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from rest_framework.decorators import api_view
from rest_framework.response import Response

from audit.models import AuditLog
from audit.services import client_ip, log_action
from billing.services import effective_plan, period_bounds
from documents.models import Document

from . import cards_pdf, docx, pdf, pptx, xlsx

MIME = {
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "pdf": "application/pdf",
    "pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
}


def _exports_this_month(user) -> int:
    start, end = period_bounds()
    return AuditLog.objects.filter(actor=user, action="document.export", created_at__gte=start, created_at__lt=end).count()


def _safe_name(title: str) -> str:
    cleaned = "".join(ch for ch in title if ch not in '\\/:*?"<>|\r\n').strip()
    return cleaned[:120] or "document"


@api_view(["GET"])
def export_document(request, pk):
    doc = get_object_or_404(Document, pk=pk, owner=request.user, is_deleted=False)
    fmt = request.query_params.get("format", "docx")
    answers = request.query_params.get("answers") in ("1", "true")
    if fmt not in MIME:
        return Response({"detail": "Формат должен быть docx, pdf, pptx или xlsx."}, status=400)
    if fmt == "pptx" and doc.doc_type != "presentation":
        return Response({"detail": "PPTX доступен только для презентаций."}, status=400)
    if _exports_this_month(request.user) >= effective_plan(request.user).exports_per_month:
        return Response({"code": "export_limit", "detail": "Лимит скачиваний на этот месяц исчерпан."}, status=402)
    if fmt == "xlsx" and doc.doc_type != "ktp":
        return Response({"detail": "XLSX доступен для КТП."}, status=400)
    if fmt == "docx":
        data = docx.render(doc, answers)
    elif fmt == "pdf":
        data = cards_pdf.render(doc, answers) if doc.doc_type == "cards" else pdf.render(doc, answers)
    elif fmt == "xlsx":
        data = xlsx.ktp(doc)
    else:
        data = pptx.render(doc)
    log_action(request.user, "document.export", target=doc, meta={"format": fmt, "answers": answers}, ip=client_ip(request))
    resp = HttpResponse(data, content_type=MIME[fmt])
    resp["Content-Disposition"] = f"attachment; filename*=UTF-8''{quote(_safe_name(doc.title) + '.' + fmt)}"
    return resp

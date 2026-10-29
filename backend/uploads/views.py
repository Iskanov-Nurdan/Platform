from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view, parser_classes
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response

from .models import Upload
from .services import extract_text


def _out(u: Upload) -> dict:
    return {"id": str(u.id), "filename": u.filename, "chars": len(u.text), "preview": u.text[:400], "created_at": u.created_at}


@api_view(["POST"])
@parser_classes([MultiPartParser])
def create_upload(request):
    f = request.FILES.get("file")
    if not f:
        return Response({"file": "Файл не передан."}, status=400)
    text = extract_text(f)
    u = Upload.objects.create(owner=request.user, filename=f.name[:255], size=f.size, content_type=f.content_type or "", text=text)
    return Response(_out(u), status=status.HTTP_201_CREATED)


@api_view(["GET"])
def upload_detail(request, pk):
    return Response(_out(get_object_or_404(Upload, pk=pk, owner=request.user)))

from django.db.models import Q
from django.utils import timezone
from django.shortcuts import get_object_or_404
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from audit.services import client_ip, log_action

from .models import Document, Folder
from .serializers import (
    DocumentListSerializer,
    DocumentSerializer,
    FolderSerializer,
    VersionListSerializer,
    VersionSerializer,
)
from .services import create_document, save_version


class FolderViewSet(viewsets.ModelViewSet):
    serializer_class = FolderSerializer
    pagination_class = None

    def get_queryset(self):
        return Folder.objects.filter(owner=self.request.user)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)


class DocumentViewSet(viewsets.ModelViewSet):
    def get_queryset(self):
        qs = Document.objects.filter(owner=self.request.user, is_deleted=False)
        p = self.request.query_params
        if p.get("doc_type"):
            qs = qs.filter(doc_type=p["doc_type"])
        if p.get("folder"):
            qs = qs.filter(folder_id=p["folder"])
        if p.get("search"):
            qs = qs.filter(Q(title__icontains=p["search"]))
        ordering = p.get("ordering")
        if ordering in ("updated_at", "-updated_at", "created_at", "-created_at", "title", "-title"):
            qs = qs.order_by(ordering)
        return qs

    def get_serializer_class(self):
        return DocumentListSerializer if self.action == "list" else DocumentSerializer

    def create(self, request, *args, **kwargs):
        s = DocumentSerializer(data=request.data, context={"request": request})
        s.is_valid(raise_exception=True)
        d = s.validated_data
        doc = create_document(
            request.user, d.get("doc_type", "custom"), d["title"], d.get("language", "ky"),
            d.get("content") or {"type": "doc", "content": []}, folder=d.get("folder"),
        )
        return Response(DocumentSerializer(doc).data, status=status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
        doc = self.get_object()
        s = DocumentSerializer(doc, data=request.data, partial=True, context={"request": request})
        s.is_valid(raise_exception=True)
        data = dict(s.validated_data)
        content = data.pop("content", None)
        note = data.pop("note", "")
        autosave = data.pop("autosave", False)
        meta_print = data.pop("meta_print", None)
        if meta_print is not None:
            data["meta"] = {**doc.meta, "print": dict(meta_print)}
        # write only the fields this request changes; a full save() would roll back a concurrent save_version
        fields = dict(data)
        if content is not None and autosave:
            fields["content"] = content
        if fields:
            Document.objects.filter(pk=doc.pk).update(**fields, updated_at=timezone.now())
        doc.refresh_from_db()
        if content is not None and not autosave:
            save_version(doc, content, request.user, note)
            doc.refresh_from_db()
        return Response(DocumentSerializer(doc).data)

    def perform_destroy(self, instance):
        instance.is_deleted = True
        instance.save(update_fields=["is_deleted", "updated_at"])
        log_action(self.request.user, "document.delete", target=instance, ip=client_ip(self.request))

    @action(detail=True, methods=["get"])
    def versions(self, request, pk=None):
        doc = self.get_object()
        return Response(VersionListSerializer(doc.versions.all(), many=True).data)

    @action(detail=True, methods=["get"], url_path=r"versions/(?P<number>\d+)")
    def version_detail(self, request, pk=None, number=None):
        doc = self.get_object()
        return Response(VersionSerializer(get_object_or_404(doc.versions, number=number)).data)

    @action(detail=True, methods=["post"], url_path=r"versions/(?P<number>\d+)/restore")
    def restore(self, request, pk=None, number=None):
        doc = self.get_object()
        old = get_object_or_404(doc.versions, number=number)
        save_version(doc, old.content, request.user, note=f"restore:{old.number}")
        doc.refresh_from_db()
        log_action(request.user, "document.restore", target=doc, meta={"from": old.number}, ip=client_ip(request))
        return Response(DocumentSerializer(doc).data)

    @action(detail=True, methods=["post"])
    def duplicate(self, request, pk=None):
        doc = self.get_object()
        suffix = " (көчүрмө)" if doc.language == "ky" else " (копия)"
        copy = create_document(
            request.user, doc.doc_type, doc.title + suffix, doc.language, doc.content, meta=doc.meta, folder=doc.folder
        )
        log_action(request.user, "document.duplicate", target=copy, meta={"from": str(doc.id)}, ip=client_ip(request))
        return Response(DocumentSerializer(copy).data, status=status.HTTP_201_CREATED)

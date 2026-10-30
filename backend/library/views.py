from django.db.models import F, Q
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from documents.models import Document
from documents.serializers import DocumentSerializer
from documents.services import create_document
from notifications.services import notify

from .models import LibraryItem

MODERATORS = ("methodist", "admin", "owner")


def _is_moderator(user):
    return user.roles.filter(code__in=MODERATORS).exists()


def _out(i, full=False):
    data = {"id": str(i.id), "title": i.title, "doc_type": i.doc_type, "language": i.language, "subject": i.subject, "grade": i.grade,
            "status": i.status, "author": i.author.profile.full_name or "—", "copies": i.copies, "created_at": i.created_at,
            "moderator_comment": i.moderator_comment}
    if full:
        data["content"] = i.content
    return data


@api_view(["POST"])
def publish(request, pk):
    doc = get_object_or_404(Document, pk=pk, owner=request.user, is_deleted=False)
    item = LibraryItem.objects.create(author=request.user, title=doc.title, doc_type=doc.doc_type, language=doc.language, content=doc.content,
                                      subject=(request.data.get("subject") or "")[:100], grade=(request.data.get("grade") or "")[:30])
    return Response(_out(item), status=status.HTTP_201_CREATED)


@api_view(["GET"])
def catalog(request):
    qs = LibraryItem.objects.filter(status="approved").select_related("author__profile")
    p = request.query_params
    for field in ("doc_type", "subject", "grade", "language"):
        if p.get(field):
            qs = qs.filter(**{f"{field}__iexact": p[field]})
    if p.get("q"):
        qs = qs.filter(Q(title__icontains=p["q"]) | Q(subject__icontains=p["q"]))
    return Response([_out(i) for i in qs[:100]])


@api_view(["GET"])
def mine(request):
    return Response([_out(i) for i in LibraryItem.objects.filter(author=request.user).select_related("author__profile")])


@api_view(["GET"])
def detail(request, pk):
    i = get_object_or_404(LibraryItem.objects.select_related("author__profile"), pk=pk)
    if i.status != "approved" and i.author_id != request.user.id and not _is_moderator(request.user):
        return Response(status=404)
    return Response(_out(i, full=True))


@api_view(["POST"])
def copy(request, pk):
    i = get_object_or_404(LibraryItem, pk=pk, status="approved")
    lang = i.language
    doc = create_document(request.user, i.doc_type, i.title, lang, i.content)
    LibraryItem.objects.filter(pk=i.pk).update(copies=F("copies") + 1)
    return Response(DocumentSerializer(doc).data, status=status.HTTP_201_CREATED)


@api_view(["GET"])
def moderation(request):
    if not _is_moderator(request.user):
        return Response({"detail": "Только для методистов."}, status=403)
    return Response([_out(i, full=True) for i in LibraryItem.objects.filter(status="pending").select_related("author__profile")])


@api_view(["POST"])
def moderate(request, pk):
    if not _is_moderator(request.user):
        return Response({"detail": "Только для методистов."}, status=403)
    i = get_object_or_404(LibraryItem, pk=pk)
    st = request.data.get("status")
    if st not in ("approved", "rejected"):
        return Response({"status": "approved или rejected"}, status=400)
    i.status, i.moderator, i.moderator_comment = st, request.user, (request.data.get("comment") or "")[:2000]
    i.save()
    notify(i.author, "library_moderated", i.title, "Опубликовано / Жарыяланды" if st == "approved" else i.moderator_comment, "/app/library")
    return Response(_out(i))

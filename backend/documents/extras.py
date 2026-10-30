"""Templates, generator presets, favourite tools and version comparison (ТЗ §5.2, §7.1, §7.3, §16)."""
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .models import Document, Favorite, GeneratorPreset, Template
from .serializers import DocumentSerializer
from .services import create_document, diff_versions


def _tpl(t):
    return {"id": str(t.id), "title": t.title, "doc_type": t.doc_type, "is_institution": t.is_institution, "created_at": t.created_at}


@api_view(["POST"])
def save_as_template(request, pk):
    doc = get_object_or_404(Document, pk=pk, owner=request.user, is_deleted=False)
    title = (request.data.get("title") or doc.title).strip()[:255]
    t = Template.objects.create(owner=request.user, doc_type=doc.doc_type, title=title, content=doc.content)
    return Response(_tpl(t), status=status.HTTP_201_CREATED)


def _templates(user):
    return Template.objects.filter(Q(owner=user) | Q(is_institution=True))


@api_view(["GET"])
def templates(request):
    qs = _templates(request.user)
    if request.query_params.get("doc_type"):
        qs = qs.filter(doc_type=request.query_params["doc_type"])
    return Response([_tpl(t) for t in qs])


@api_view(["DELETE"])
def delete_template(request, pk):
    get_object_or_404(Template, pk=pk, owner=request.user).delete()
    return Response(status=204)


@api_view(["POST"])
def template_create_document(request, pk):
    t = get_object_or_404(_templates(request.user), pk=pk)
    lang = getattr(getattr(request.user, "profile", None), "language", "ky")
    doc = create_document(request.user, t.doc_type, t.title, lang, t.content)
    return Response(DocumentSerializer(doc).data, status=status.HTTP_201_CREATED)


def _preset(p):
    return {"id": str(p.id), "generator_type": p.generator_type, "name": p.name, "parameters": p.parameters}


@api_view(["GET", "POST"])
def presets(request):
    if request.method == "GET":
        qs = GeneratorPreset.objects.filter(owner=request.user, generator_type=request.query_params.get("generator_type", ""))
        return Response([_preset(p) for p in qs])
    name = (request.data.get("name") or "").strip()
    params = request.data.get("parameters")
    if not name or not isinstance(params, dict):
        return Response({"detail": "Нужны name и parameters."}, status=400)
    p = GeneratorPreset.objects.create(owner=request.user, generator_type=str(request.data.get("generator_type", ""))[:32], name=name[:120], parameters=params)
    return Response(_preset(p), status=status.HTTP_201_CREATED)


@api_view(["DELETE"])
def delete_preset(request, pk):
    get_object_or_404(GeneratorPreset, pk=pk, owner=request.user).delete()
    return Response(status=204)


@api_view(["GET", "POST"])
def favorites(request):
    if request.method == "GET":
        return Response(list(Favorite.objects.filter(owner=request.user).order_by("created_at").values_list("generator_type", flat=True)))
    from generators import registry

    code = request.data.get("generator_type")
    if code not in {g.code for g in registry.all_types()}:
        return Response({"generator_type": "Неизвестный инструмент."}, status=400)
    _, created = Favorite.objects.get_or_create(owner=request.user, generator_type=code)
    return Response({"generator_type": code}, status=201 if created else 200)


@api_view(["DELETE"])
def delete_favorite(request, code):
    Favorite.objects.filter(owner=request.user, generator_type=code).delete()
    return Response(status=204)


@api_view(["GET"])
def compare_versions(request, pk):
    doc = get_object_or_404(Document, pk=pk, owner=request.user, is_deleted=False)
    try:
        a, b = int(request.query_params["a"]), int(request.query_params["b"])
    except (KeyError, ValueError):
        return Response({"detail": "Укажите a и b."}, status=400)
    va = get_object_or_404(doc.versions, number=a)
    vb = get_object_or_404(doc.versions, number=b)
    return Response(diff_versions(va.content, vb.content))


@api_view(["POST"])
def feedback(request, pk):
    from .models import Feedback

    doc = get_object_or_404(Document, pk=pk, owner=request.user, is_deleted=False)
    try:
        rating = int(request.data.get("rating"))
    except (TypeError, ValueError):
        rating = 0
    if not 1 <= rating <= 5:
        return Response({"rating": "1–5"}, status=400)
    obj, created = Feedback.objects.update_or_create(document=doc, user=request.user,
                                                     defaults={"rating": rating, "comment": (request.data.get("comment") or "")[:2000]})
    return Response({"rating": obj.rating, "comment": obj.comment}, status=201 if created else 200)

from django.http import Http404
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .banks import BANKS
from .models import SelfTestResult
from .services import score


def _bank(code):
    if code not in BANKS:
        raise Http404
    return BANKS[code]


@api_view(["GET"])
@permission_classes([AllowAny])
def list_tests(request):
    return Response([{"code": c, "title_ky": b["title"][0], "title_ru": b["title"][1], "questions_count": len(b["questions"]), "minutes": b["minutes"]}
                     for c, b in BANKS.items()])


@api_view(["GET"])
@permission_classes([AllowAny])
def test_questions(request, code):
    b = _bank(code)
    return Response({"code": code, "title_ky": b["title"][0], "title_ru": b["title"][1], "minutes": b["minutes"],
                     "questions": [{"id": q["id"], "text_ky": q["text_ky"], "text_ru": q["text_ru"]} for q in b["questions"]]})


@api_view(["POST"])
@permission_classes([AllowAny])
def submit(request, code):
    _bank(code)
    result = score(code, request.data.get("answers"))
    if request.user.is_authenticated:
        r = SelfTestResult.objects.create(user=request.user, test_code=code, answers=request.data["answers"], scores=result["scores"])
        result["id"] = str(r.id)
    return Response(result)


@api_view(["GET"])
def history(request):
    return Response([{"id": str(r.id), "test_code": r.test_code, "scores": r.scores, "created_at": r.created_at}
                     for r in SelfTestResult.objects.filter(user=request.user)])

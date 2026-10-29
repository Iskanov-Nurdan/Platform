import uuid

from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from audit.services import client_ip, log_action
from documents.models import Document

from .models import Attempt, AttemptAnswer, Test
from .serializers import AttemptListSerializer, PublicTestSerializer, attempt_result
from .services import grade, publish, recompute


@api_view(["POST"])
def publish_test(request):
    doc = get_object_or_404(Document, pk=request.data.get("document_id"), owner=request.user, doc_type="test", is_deleted=False)
    tests = publish(doc)
    log_action(request.user, "test.publish", target=doc, ip=client_ip(request))
    return Response([{"id": str(t.id), "variant_label": t.variant_label} for t in tests], status=status.HTTP_201_CREATED)


@api_view(["GET"])
def tests_of_document(request):
    try:
        doc_id = uuid.UUID(request.query_params.get("document_id", ""))
    except ValueError:
        return Response([])
    qs = Test.objects.filter(owner=request.user, document_id=doc_id, is_published=True).order_by("variant_label")
    return Response([{"id": str(t.id), "variant_label": t.variant_label, "published_at": t.published_at} for t in qs])


@api_view(["GET"])
def test_detail(request, pk):
    test = get_object_or_404(Test.objects.prefetch_related("questions"), pk=pk, is_published=True)
    return Response(PublicTestSerializer(test).data)


@api_view(["GET"])
def test_attempts(request, pk):
    test = get_object_or_404(Test, pk=pk, owner=request.user)
    qs = test.attempts.filter(submitted_at__isnull=False).select_related("test", "user")
    return Response(AttemptListSerializer(qs, many=True).data)


@api_view(["GET", "POST"])
def attempts(request):
    if request.method == "GET":
        qs = Attempt.objects.filter(user=request.user).select_related("test", "user")
        return Response(AttemptListSerializer(qs, many=True).data)
    test = get_object_or_404(Test, pk=request.data.get("test_id"), is_published=True)
    if test.owner_id != request.user.id:
        # results reveal correct answers, so a student gets one submitted attempt; the author may retake freely
        done = test.attempts.filter(user=request.user, submitted_at__isnull=False).first()
        if done:
            return Response({"code": "already_submitted", "attempt_id": str(done.id)}, status=409)
        open_attempt = test.attempts.filter(user=request.user, submitted_at__isnull=True).first()
        if open_attempt:
            return Response({"id": str(open_attempt.id), "test_id": str(test.id), "started_at": open_attempt.started_at})
    attempt = Attempt.objects.create(test=test, user=request.user)
    return Response({"id": str(attempt.id), "test_id": str(test.id), "started_at": attempt.started_at}, status=status.HTTP_201_CREATED)


def _visible_attempt(request, pk):
    attempt = get_object_or_404(Attempt.objects.select_related("test", "user"), pk=pk)
    if attempt.user_id != request.user.id and attempt.test.owner_id != request.user.id:
        from django.http import Http404

        raise Http404
    return attempt


@api_view(["GET"])
def attempt_detail(request, pk):
    attempt = _visible_attempt(request, pk)
    if attempt.submitted_at is None:
        return Response({"id": str(attempt.id), "test_id": str(attempt.test_id), "started_at": attempt.started_at, "submitted_at": None})
    return Response(attempt_result(attempt, request.user))


@api_view(["POST"])
def submit(request, pk):
    with transaction.atomic():
        attempt = get_object_or_404(Attempt.objects.select_for_update(), pk=pk, user=request.user)
        if attempt.submitted_at is not None:
            return Response({"detail": "Попытка уже отправлена."}, status=409)
        answers = request.data.get("answers") or []
        if not isinstance(answers, list):
            return Response({"answers": "Ожидается список."}, status=400)
        responses = {str(a.get("question_id")): a.get("response") for a in answers if isinstance(a, dict)}
        grade(attempt, responses)
    return Response(attempt_result(attempt, request.user))


@api_view(["POST"])
def review(request, pk):
    attempt = _visible_attempt(request, pk)
    if attempt.test.owner_id != request.user.id:
        return Response({"detail": "Проверять может только автор теста."}, status=403)
    answer = get_object_or_404(AttemptAnswer.objects.select_related("question"), attempt=attempt, question_id=request.data.get("question_id"))
    try:
        points = int(request.data.get("points"))
    except (TypeError, ValueError):
        return Response({"points": "Нужно целое число."}, status=400)
    if not 0 <= points <= answer.question.points:
        return Response({"points": f"От 0 до {answer.question.points}."}, status=400)
    answer.points_awarded = points
    answer.is_correct = points == answer.question.points
    answer.needs_review = False
    answer.save()
    recompute(attempt)
    log_action(request.user, "test.review", target=attempt, meta={"question": str(answer.question_id), "points": points}, ip=client_ip(request))
    return Response(attempt_result(attempt, request.user))


@api_view(["GET"])
def export_attempts(request, pk):
    from django.http import HttpResponse

    from exports.xlsx import attempts as attempts_xlsx

    test = get_object_or_404(Test, pk=pk, owner=request.user)
    rows = [attempt_result(a, request.user) for a in test.attempts.filter(submitted_at__isnull=False).select_related("user", "test")]
    for r in rows:
        r["submitted_at"] = r["submitted_at"].strftime("%d.%m.%Y %H:%M") if r["submitted_at"] else ""
    resp = HttpResponse(attempts_xlsx(test, rows), content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
    resp["Content-Disposition"] = "attachment; filename*=UTF-8''results.xlsx"
    return resp

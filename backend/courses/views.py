from django.db.models import Q
from django.http import Http404, HttpResponse
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from . import certificate_pdf
from .models import Assignment, AssignmentSubmission, Certificate, Course, Enrollment, Lesson
from .services import complete_lesson, has_access, issue_certificate, progress


def _lang(request):
    lang = request.query_params.get("lang")
    if lang in ("ky", "ru"):
        return lang
    prof = getattr(request.user, "profile", None) if request.user.is_authenticated else None
    return getattr(prof, "language", "ky")


def _visible_courses(request):
    from marketplace.services import inactive_sellers

    qs = Course.objects.filter(is_published=True).exclude(teacher__in=inactive_sellers())
    if request.user.is_authenticated:
        return qs.filter(Q(access__in=["free", "paid"]) | Q(accesses__user=request.user) | Q(teacher=request.user)
                         | Q(organization__memberships__user=request.user)).distinct()
    return qs.filter(access__in=["free", "paid"])


def _card(c, user=None):
    data = {"slug": c.slug, "title_ky": c.title_ky, "title_ru": c.title_ru, "description_ky": c.description_ky, "description_ru": c.description_ru,
            "access": c.access, "price_som": c.price_som, "duration_hours": c.duration_hours, "teacher_name": c.teacher_name}
    if user is not None and user.is_authenticated:
        e = Enrollment.objects.filter(course=c, user=user).first()
        data.update(enrolled=bool(e), has_access=has_access(user, c), progress=progress(e) if e else 0)
    return data


@api_view(["GET"])
@permission_classes([AllowAny])
def catalog(request):
    qs = _visible_courses(request)
    if request.query_params.get("access") in ("free", "paid"):
        qs = qs.filter(access=request.query_params["access"])
    return Response([_card(c, request.user) for c in qs])


@api_view(["GET"])
@permission_classes([AllowAny])
def course_detail(request, slug):
    c = get_object_or_404(_visible_courses(request), slug=slug)
    data = _card(c, request.user)
    e = Enrollment.objects.filter(course=c, user=request.user).first() if request.user.is_authenticated else None
    done = set(e.progress.values_list("lesson_id", flat=True)) if e else set()
    data.update(goals_ky=c.goals_ky, goals_ru=c.goals_ru, has_final_test=bool(c.final_test_id),
                final_test_id=str(c.final_test_id) if c.final_test_id else None,
                certificate_number=getattr(getattr(e, "certificate", None), "number", None) if e else None,
                modules=[{"id": str(m.id), "title_ky": m.title_ky, "title_ru": m.title_ru,
                          "lessons": [{"id": str(l.id), "title_ky": l.title_ky, "title_ru": l.title_ru, "completed": l.id in done} for l in m.lessons.all()]}
                         for m in c.modules.prefetch_related("lessons")])
    return Response(data)


@api_view(["POST"])
def enroll(request, slug):
    c = get_object_or_404(Course, slug=slug, is_published=True)
    if not has_access(request.user, c):
        if c.access == "paid":
            return Response({"code": "payment_required", "price_som": c.price_som}, status=402)
        return Response({"detail": "Курс доступен только сотрудникам организации."}, status=403)
    e, created = Enrollment.objects.get_or_create(course=c, user=request.user)
    return Response({"enrolled": True, "progress": progress(e)}, status=201 if created else 200)


def _enrolled_lesson(request, lesson_id, slug=None):
    lesson = get_object_or_404(Lesson.objects.select_related("module__course"), pk=lesson_id)
    c = lesson.module.course
    if slug and c.slug != slug:
        raise Http404
    if c.teacher_id != request.user.id and (not Enrollment.objects.filter(course=c, user=request.user).exists() or not has_access(request.user, c)):
        return lesson, False
    return lesson, True


@api_view(["GET"])
def lesson_detail(request, slug, pk):
    lesson, ok = _enrolled_lesson(request, pk, slug)
    if not ok:
        return Response({"detail": "Запишитесь на курс, чтобы открыть урок."}, status=403)
    lang = _lang(request)
    return Response({"id": str(lesson.id), "title_ky": lesson.title_ky, "title_ru": lesson.title_ru,
                     "body": lesson.body_ky if lang == "ky" else lesson.body_ru, "video_url": lesson.video_url, "materials": lesson.materials,
                     "assignments": [{"id": str(a.id), "title_ky": a.title_ky, "title_ru": a.title_ru, "description_ky": a.description_ky, "description_ru": a.description_ru,
                                      "my_submission": _my_sub(a, request.user)} for a in lesson.assignments.all()]})


def _my_sub(a, user):
    s = a.submissions.filter(user=user).order_by("-created_at").first()
    return {"id": str(s.id), "text": s.text, "grade": s.grade, "feedback": s.feedback} if s else None


@api_view(["POST"])
def lesson_complete(request, pk):
    lesson, ok = _enrolled_lesson(request, pk)
    if not ok or complete_lesson(request.user, lesson) is None:
        return Response({"detail": "Нет доступа."}, status=403)
    e = Enrollment.objects.get(course=lesson.module.course, user=request.user)
    return Response({"progress": progress(e)})


@api_view(["POST"])
def submit_assignment(request, pk):
    a = get_object_or_404(Assignment.objects.select_related("lesson__module__course"), pk=pk)
    _, ok = _enrolled_lesson(request, a.lesson_id)
    text = (request.data.get("text") or "").strip()
    if not ok:
        return Response({"detail": "Нет доступа."}, status=403)
    if not text:
        return Response({"text": "Пустой ответ."}, status=400)
    s = AssignmentSubmission.objects.create(assignment=a, user=request.user, text=text[:10000])
    return Response({"id": str(s.id), "text": s.text, "grade": None, "feedback": ""}, status=status.HTTP_201_CREATED)


@api_view(["GET"])
def course_submissions(request, slug):
    c = get_object_or_404(Course, slug=slug, teacher=request.user)
    subs = AssignmentSubmission.objects.filter(assignment__lesson__module__course=c).select_related("user", "assignment")
    return Response([{"id": str(s.id), "user_email": s.user.email, "assignment": s.assignment.title_ru, "text": s.text, "grade": s.grade,
                      "feedback": s.feedback, "created_at": s.created_at} for s in subs])


@api_view(["POST"])
def grade_submission(request, pk):
    s = get_object_or_404(AssignmentSubmission, pk=pk, assignment__lesson__module__course__teacher=request.user)
    try:
        grade = int(request.data.get("grade"))
    except (TypeError, ValueError):
        return Response({"grade": "1–5"}, status=400)
    if not 1 <= grade <= 5:
        return Response({"grade": "1–5"}, status=400)
    s.grade, s.feedback = grade, (request.data.get("feedback") or "")[:3000]
    s.save()
    return Response({"id": str(s.id), "grade": s.grade, "feedback": s.feedback})


@api_view(["GET"])
def my_courses(request):
    out = []
    for e in Enrollment.objects.filter(user=request.user).select_related("course"):
        data = _card(e.course, request.user)
        data["certificate_number"] = getattr(getattr(e, "certificate", None), "number", None)
        out.append(data)
    return Response(out)


@api_view(["GET"])
def certificate(request, slug):
    e = get_object_or_404(Enrollment, course__slug=slug, user=request.user)
    cert = issue_certificate(e)
    if cert is None:
        return Response({"detail": "Завершите все уроки и итоговый тест."}, status=403)
    resp = HttpResponse(certificate_pdf.render(cert, _lang(request)), content_type="application/pdf")
    resp["Content-Disposition"] = f"attachment; filename*=UTF-8''certificate-{cert.number}.pdf"
    return resp


@api_view(["GET"])
@permission_classes([AllowAny])
def verify_certificate(request, number):
    cert = get_object_or_404(Certificate.objects.select_related("enrollment__course", "enrollment__user__profile"), number=number)
    e = cert.enrollment
    return Response({"valid": True, "number": cert.number, "issued_at": cert.issued_at, "holder": e.user.profile.full_name or "—",
                     "course_title_ky": e.course.title_ky, "course_title_ru": e.course.title_ru, "duration_hours": e.course.duration_hours})

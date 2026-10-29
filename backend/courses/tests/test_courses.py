import pytest
from rest_framework.test import APIClient

from courses.models import Course, CourseAccess, Lesson
from notifications.models import Notification

pytestmark = pytest.mark.django_db


def lessons_of(slug):
    return list(Lesson.objects.filter(module__course__slug=slug).order_by("module__order", "order"))


def test_catalog_lists_10_programs(api):
    api.force_authenticate(None)
    r = APIClient().get("/api/v1/courses/")
    assert r.status_code == 200
    slugs = {c["slug"] for c in r.json()}
    assert len(slugs) == 10
    assert {"konstruktivnyi-uchitel", "creative-mentor", "pedagogical-methods", "digital-tools", "neural-networks"} <= slugs


def test_course_page_has_program_without_lesson_bodies(auth):
    r = auth.get("/api/v1/courses/konstruktivnyi-uchitel/")
    assert r.status_code == 200
    body = r.json()
    assert body["modules"] and body["modules"][0]["lessons"]
    assert "body" not in body["modules"][0]["lessons"][0]


def test_free_enroll_and_progress_percent(auth):
    assert auth.post("/api/v1/courses/konstruktivnyi-uchitel/enroll/").status_code == 201
    ls = lessons_of("konstruktivnyi-uchitel")
    r = auth.get(f"/api/v1/courses/konstruktivnyi-uchitel/lessons/{ls[0].id}/")
    assert r.status_code == 200 and r.json()["body"]["type"] == "doc"
    auth.post(f"/api/v1/lessons/{ls[0].id}/complete/")
    my = auth.get("/api/v1/courses/my/").json()
    assert my[0]["progress"] == round(100 / len(ls))


def test_lessons_need_enrollment(auth):
    ls = lessons_of("konstruktivnyi-uchitel")
    assert auth.get(f"/api/v1/courses/konstruktivnyi-uchitel/lessons/{ls[0].id}/").status_code == 403


def test_paid_course_lessons_forbidden_without_access(auth):
    course = Course.objects.get(slug="neural-networks")
    assert course.access == "paid" and course.price_som > 0
    ls = lessons_of("neural-networks")
    assert auth.get(f"/api/v1/courses/neural-networks/lessons/{ls[0].id}/").status_code == 403
    assert auth.get("/api/v1/courses/neural-networks/").status_code == 200


def test_paid_enroll_402_then_access_after_grant(auth, user):
    r = auth.post("/api/v1/courses/neural-networks/enroll/")
    assert r.status_code == 402 and r.json()["code"] == "payment_required"
    CourseAccess.objects.create(course=Course.objects.get(slug="neural-networks"), user=user, source="manual")
    assert auth.post("/api/v1/courses/neural-networks/enroll/").status_code == 201
    ls = lessons_of("neural-networks")
    assert auth.get(f"/api/v1/courses/neural-networks/lessons/{ls[0].id}/").status_code == 200


def test_corporate_course_hidden_and_forbidden(auth, make_user):
    c = Course.objects.create(slug="corp", title_ky="К", title_ru="К", description_ky="", description_ru="", access="corporate", is_published=True)
    assert "corp" not in {x["slug"] for x in auth.get("/api/v1/courses/").json()}
    assert auth.post("/api/v1/courses/corp/enroll/").status_code == 403


def _finish_all(auth, slug):
    auth.post(f"/api/v1/courses/{slug}/enroll/")
    for lesson in lessons_of(slug):
        auth.post(f"/api/v1/lessons/{lesson.id}/complete/")


def test_certificate_requires_all_lessons_and_test(auth, user):
    auth.post("/api/v1/courses/konstruktivnyi-uchitel/enroll/")
    first = lessons_of("konstruktivnyi-uchitel")[0]
    auth.post(f"/api/v1/lessons/{first.id}/complete/")
    assert auth.get("/api/v1/courses/konstruktivnyi-uchitel/certificate/").status_code == 403
    _finish_all(auth, "konstruktivnyi-uchitel")
    r = auth.get("/api/v1/courses/konstruktivnyi-uchitel/certificate/")
    assert r.status_code == 200 and r["Content-Type"] == "application/pdf"
    assert Notification.objects.filter(user=user, kind="certificate_issued").count() == 1


def test_certificate_with_final_test_needs_70_percent(auth, user):
    from assessments.services import publish
    from documents.services import create_document
    from generators.services import generate_sync

    doc = generate_sync(user, "test", "ru", {"subject": "Педагогика", "grade": "курс", "topic": "Методика", "questions_count": 5, "kinds": ["true_false"]})
    test = publish(doc)[0]
    course = Course.objects.get(slug="konstruktivnyi-uchitel")
    course.final_test = test
    course.save()
    _finish_all(auth, "konstruktivnyi-uchitel")
    assert auth.get("/api/v1/courses/konstruktivnyi-uchitel/certificate/").status_code == 403
    a = auth.post("/api/v1/test-attempts/", {"test_id": str(test.id)}, format="json").json()
    answers = [{"question_id": str(q.id), "response": q.key.answer} for q in test.questions.select_related("key")]
    auth.post(f"/api/v1/test-attempts/{a['id']}/submit/", {"answers": answers}, format="json")
    assert auth.get("/api/v1/courses/konstruktivnyi-uchitel/certificate/").status_code == 200
    _ = create_document  # imported for clarity of fixtures


def test_certificate_pdf_and_verify(auth):
    _finish_all(auth, "konstruktivnyi-uchitel")
    auth.get("/api/v1/courses/konstruktivnyi-uchitel/certificate/")
    number = auth.get("/api/v1/courses/my/").json()[0]["certificate_number"]
    r = APIClient().get(f"/api/v1/certificates/{number}/verify/")
    assert r.status_code == 200 and r.json()["valid"] is True and r.json()["course_title_ru"]
    assert APIClient().get("/api/v1/certificates/NOPE-0000/verify/").status_code == 404


def test_course_teacher_grades_only_own_course(auth, user, make_user):
    teacher = make_user(email="ct@example.com", roles=("registered", "course_teacher"))
    course = Course.objects.get(slug="konstruktivnyi-uchitel")
    course.teacher = teacher
    course.save()
    auth.post("/api/v1/courses/konstruktivnyi-uchitel/enroll/")
    lesson = lessons_of("konstruktivnyi-uchitel")[0]
    assignment = lesson.assignments.first()
    sub = auth.post(f"/api/v1/assignments/{assignment.id}/submit/", {"text": "Менин жообум"}, format="json")
    assert sub.status_code == 201
    t = APIClient()
    t.force_authenticate(teacher)
    assert len(t.get("/api/v1/courses/konstruktivnyi-uchitel/submissions/").json()) == 1
    assert t.post(f"/api/v1/submissions/{sub.json()['id']}/grade/", {"grade": 5, "feedback": "Жакшы"}, format="json").status_code == 200
    stranger = APIClient()
    stranger.force_authenticate(make_user(email="ct2@example.com", roles=("registered", "course_teacher")))
    assert stranger.get("/api/v1/courses/konstruktivnyi-uchitel/submissions/").status_code == 404
    assert stranger.post(f"/api/v1/submissions/{sub.json()['id']}/grade/", {"grade": 2}, format="json").status_code == 404

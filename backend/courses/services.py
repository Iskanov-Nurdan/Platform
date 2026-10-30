import secrets

from django.db import IntegrityError, transaction

from notifications.services import notify

from .models import Certificate, CourseAccess, Enrollment, Lesson, LessonProgress


def has_access(user, course) -> bool:
    if course.teacher_id == user.id:
        return True
    if course.access == "free":
        return True
    if course.access == "corporate" and course.organization_id:
        from organizations.models import Membership

        if Membership.objects.filter(user=user, org_id=course.organization_id).exists():
            return True
    return CourseAccess.objects.filter(course=course, user=user).exists()


def lessons_count(course) -> int:
    return Lesson.objects.filter(module__course=course).count()


def progress(enrollment) -> int:
    total = lessons_count(enrollment.course)
    done = enrollment.progress.count()
    return round(done * 100 / total) if total else 0


def final_test_passed(enrollment) -> bool:
    course = enrollment.course
    if not course.final_test_id:
        return True
    for a in course.final_test.attempts.filter(user=enrollment.user, submitted_at__isnull=False):
        if a.max_score and a.score * 100 >= course.pass_percent * a.max_score:
            return True
    return False


def issue_certificate(enrollment) -> Certificate | None:
    if progress(enrollment) < 100 or not final_test_passed(enrollment):
        return None
    existing = Certificate.objects.filter(enrollment=enrollment).first()
    if existing:
        return existing
    for _ in range(5):
        try:
            with transaction.atomic():
                cert = Certificate.objects.create(enrollment=enrollment, number=f"KU-{secrets.token_hex(4).upper()}")
            break
        except IntegrityError:
            continue
    notify(enrollment.user, "certificate_issued", f"Сертификат: {enrollment.course.title_ru}", cert.number, f"/app/courses/{enrollment.course.slug}")
    return cert


def complete_lesson(user, lesson) -> LessonProgress | None:
    enrollment = Enrollment.objects.filter(course=lesson.module.course, user=user).first()
    if enrollment is None:
        return None
    obj, _ = LessonProgress.objects.get_or_create(enrollment=enrollment, lesson=lesson)
    return obj

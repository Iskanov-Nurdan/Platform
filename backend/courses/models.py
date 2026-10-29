from django.conf import settings
from django.db import models

from common.models import BaseModel

ACCESS = [("free", "Бесплатный"), ("paid", "Платный"), ("corporate", "Корпоративный")]


class Course(BaseModel):
    slug = models.SlugField(unique=True)
    title_ky = models.CharField(max_length=200)
    title_ru = models.CharField(max_length=200)
    description_ky = models.TextField(blank=True)
    description_ru = models.TextField(blank=True)
    goals_ky = models.TextField(blank=True)
    goals_ru = models.TextField(blank=True)
    teacher = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="taught_courses")
    teacher_name = models.CharField(max_length=150, blank=True)
    duration_hours = models.PositiveSmallIntegerField(default=8)
    price_som = models.PositiveIntegerField(default=0)
    access = models.CharField(max_length=10, choices=ACCESS, default="free")
    organization = models.ForeignKey("organizations.Organization", null=True, blank=True, on_delete=models.CASCADE, related_name="courses")
    final_test = models.ForeignKey("assessments.Test", null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    pass_percent = models.PositiveSmallIntegerField(default=70)
    is_published = models.BooleanField(default=True)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        verbose_name = "курс"
        verbose_name_plural = "курсы"
        ordering = ["order", "title_ru"]

    def __str__(self):
        return self.title_ru


class CourseModule(BaseModel):
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="modules")
    order = models.PositiveSmallIntegerField(default=0)
    title_ky = models.CharField(max_length=200)
    title_ru = models.CharField(max_length=200)

    class Meta:
        ordering = ["order"]


class Lesson(BaseModel):
    module = models.ForeignKey(CourseModule, on_delete=models.CASCADE, related_name="lessons")
    order = models.PositiveSmallIntegerField(default=0)
    title_ky = models.CharField(max_length=200)
    title_ru = models.CharField(max_length=200)
    body_ky = models.JSONField(default=dict)
    body_ru = models.JSONField(default=dict)
    video_url = models.URLField(blank=True)
    materials = models.JSONField(default=list, blank=True)

    class Meta:
        ordering = ["order"]


class Assignment(BaseModel):
    lesson = models.ForeignKey(Lesson, on_delete=models.CASCADE, related_name="assignments")
    title_ky = models.CharField(max_length=200)
    title_ru = models.CharField(max_length=200)
    description_ky = models.TextField(blank=True)
    description_ru = models.TextField(blank=True)


class Enrollment(BaseModel):
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="enrollments")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="enrollments")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["course", "user"], name="uniq_enrollment")]


class LessonProgress(BaseModel):
    enrollment = models.ForeignKey(Enrollment, on_delete=models.CASCADE, related_name="progress")
    lesson = models.ForeignKey(Lesson, on_delete=models.CASCADE)
    completed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["enrollment", "lesson"], name="uniq_lesson_progress")]


class AssignmentSubmission(BaseModel):
    assignment = models.ForeignKey(Assignment, on_delete=models.CASCADE, related_name="submissions")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    text = models.TextField()
    grade = models.PositiveSmallIntegerField(null=True, blank=True)
    feedback = models.TextField(blank=True)


class CourseAccess(BaseModel):
    SOURCES = [("payment", "Оплата"), ("org", "Организация"), ("manual", "Вручную")]
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="accesses")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="course_accesses")
    source = models.CharField(max_length=10, choices=SOURCES)

    class Meta:
        verbose_name = "доступ к курсу"
        verbose_name_plural = "доступы к курсам"
        constraints = [models.UniqueConstraint(fields=["course", "user"], name="uniq_course_access")]


class Certificate(BaseModel):
    enrollment = models.OneToOneField(Enrollment, on_delete=models.CASCADE, related_name="certificate")
    number = models.CharField(max_length=20, unique=True)
    issued_at = models.DateTimeField(auto_now_add=True)

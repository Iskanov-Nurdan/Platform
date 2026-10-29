from django.conf import settings
from django.db import models

from common.models import BaseModel


class Test(BaseModel):
    __test__ = False  # not a pytest class

    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="tests")
    document = models.ForeignKey("documents.Document", on_delete=models.CASCADE, related_name="published_tests")
    variant_label = models.CharField("вариант", max_length=2)
    title = models.CharField("название", max_length=255)
    time_limit_min = models.PositiveSmallIntegerField("время, мин", default=30)
    is_published = models.BooleanField(default=True)
    published_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "опубликованный тест"
        verbose_name_plural = "опубликованные тесты"
        ordering = ["-published_at", "variant_label"]

    def __str__(self):
        return f"{self.title} ({self.variant_label})"


class Question(BaseModel):
    """Public part of a question. Never contains the answer."""

    test = models.ForeignKey(Test, on_delete=models.CASCADE, related_name="questions")
    order = models.PositiveSmallIntegerField()
    kind = models.CharField(max_length=16)
    text = models.TextField()
    difficulty = models.CharField(max_length=16)
    thinking = models.CharField(max_length=16)
    points = models.PositiveSmallIntegerField(default=1)
    topic = models.CharField(max_length=200, blank=True)
    payload = models.JSONField(default=dict)

    class Meta:
        ordering = ["order"]


class AnswerKey(BaseModel):
    question = models.OneToOneField(Question, on_delete=models.CASCADE, related_name="key")
    answer = models.JSONField()
    explanation = models.TextField(blank=True)


class Attempt(BaseModel):
    test = models.ForeignKey(Test, on_delete=models.CASCADE, related_name="attempts")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="test_attempts")
    started_at = models.DateTimeField(auto_now_add=True)
    submitted_at = models.DateTimeField(null=True, blank=True)
    score = models.PositiveIntegerField(default=0)
    max_score = models.PositiveIntegerField(default=0)

    class Meta:
        verbose_name = "попытка"
        verbose_name_plural = "попытки"
        ordering = ["-started_at"]


class AttemptAnswer(BaseModel):
    attempt = models.ForeignKey(Attempt, on_delete=models.CASCADE, related_name="answers")
    question = models.ForeignKey(Question, on_delete=models.CASCADE)
    response = models.JSONField(null=True)
    is_correct = models.BooleanField(null=True)
    points_awarded = models.PositiveSmallIntegerField(default=0)
    needs_review = models.BooleanField(default=False)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["attempt", "question"], name="uniq_attempt_question")]

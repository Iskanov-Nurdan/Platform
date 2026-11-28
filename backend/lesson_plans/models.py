from django.core.exceptions import ValidationError
from django.db import models

from common.models import BaseModel


def validate_stages(value):
    if not isinstance(value, list) or not value:
        raise ValidationError("Нужен хотя бы один этап.")
    keys = set()
    for s in value:
        if not isinstance(s, dict) or not s.get("key") or not s.get("name_ru") or not s.get("name_ky"):
            raise ValidationError("У каждого этапа должны быть key, name_ky, name_ru.")
        if s["key"] in keys:
            raise ValidationError(f"Повторяющийся ключ этапа: {s['key']}")
        keys.add(s["key"])
        if float(s.get("share", 0)) <= 0:
            raise ValidationError("share каждого этапа должен быть > 0.")


class LessonModel(BaseModel):
    code = models.CharField("код", max_length=16, unique=True)
    name_ky = models.CharField("название (ky)", max_length=100)
    name_ru = models.CharField("название (ru)", max_length=100)
    description_ky = models.TextField("описание (ky)", blank=True)
    description_ru = models.TextField("описание (ru)", blank=True)
    stages = models.JSONField(
        "этапы", validators=[validate_stages],
        help_text='Список: [{"key", "name_ky", "name_ru", "description_ky", "description_ru", "share"}]. share — доля времени.',
    )
    is_active = models.BooleanField("включена", default=True)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        verbose_name = "модель урока"
        verbose_name_plural = "модели уроков"
        ordering = ["order"]

    def __str__(self):
        return self.name_ru


def allocate_minutes(shares: list[float], total: int) -> list[int]:
    s = sum(shares)
    mins = [max(1, int(total * x / s)) for x in shares]
    mins[-1] += total - sum(mins)
    return mins


GRADES = [(str(n), str(n)) for n in range(1, 12)]


class CalendarPlan(BaseModel):
    """Календарный план одного предмета в одном классе: список тем по четвертям.

    owner = None — общий план (заводит администратор, виден всем учителям); иначе — личный план учителя.
    """

    owner = models.ForeignKey("accounts.User", null=True, blank=True, on_delete=models.CASCADE, related_name="calendar_plans",
                              verbose_name="владелец", help_text="Пусто — общий план для всех учителей.")
    subject = models.CharField("предмет", max_length=100)
    grade = models.CharField("класс", max_length=2, choices=GRADES)
    language = models.CharField("язык", max_length=2, default="ky")
    academic_year = models.CharField("учебный год", max_length=9, blank=True)
    topics = models.JSONField(
        "темы", default=list, blank=True,
        help_text='Список: [{"title": "Бөлчөктөр", "quarter": 1, "hours": 2}]. quarter и hours необязательны.',
    )

    class Meta:
        verbose_name = "календарный план"
        verbose_name_plural = "календарные планы"
        ordering = ["grade", "subject"]
        indexes = [models.Index(fields=["grade", "subject"])]

    def __str__(self):
        return f"{self.subject}, {self.grade} класс"

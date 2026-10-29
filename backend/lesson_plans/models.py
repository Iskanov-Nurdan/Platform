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

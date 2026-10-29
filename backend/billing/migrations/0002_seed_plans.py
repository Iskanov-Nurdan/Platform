from django.db import migrations

P0 = ["ktp", "umk", "syllabus", "lesson_plan", "presentation", "test"]
PLANS = [
    ("free", "Акысыз", "Бесплатный", 20, 0, 1),
    ("pro", "Pro", "Pro", 300, 490, 2),
    ("school", "Мектеп", "Школа", 2000, 0, 3),
]


def seed(apps, schema_editor):
    Plan = apps.get_model("billing", "Plan")
    for code, ky, ru, n, price, order in PLANS:
        Plan.objects.update_or_create(
            code=code,
            defaults=dict(name_ky=ky, name_ru=ru, monthly_generations=n, price_som=price, order=order, allowed_generators=P0),
        )


class Migration(migrations.Migration):
    dependencies = [("billing", "0001_initial")]
    operations = [migrations.RunPython(seed, migrations.RunPython.noop)]

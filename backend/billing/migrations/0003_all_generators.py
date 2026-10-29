from django.db import migrations

ALL = ["ktp", "umk", "syllabus", "lesson_plan", "presentation", "test",
       "exam", "module_work", "worksheet", "cards", "summary", "referat", "srs", "business_doc", "speech"]


def forward(apps, schema_editor):
    apps.get_model("billing", "Plan").objects.update(allowed_generators=ALL)


class Migration(migrations.Migration):
    dependencies = [("billing", "0002_seed_plans")]
    operations = [migrations.RunPython(forward, migrations.RunPython.noop)]

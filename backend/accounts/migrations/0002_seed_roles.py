from django.db import migrations

from accounts.models import ROLE_CODES


def seed(apps, schema_editor):
    Role = apps.get_model("accounts", "Role")
    for code, name in ROLE_CODES:
        Role.objects.update_or_create(code=code, defaults={"name": name})


class Migration(migrations.Migration):
    dependencies = [("accounts", "0001_initial")]
    operations = [migrations.RunPython(seed, migrations.RunPython.noop)]

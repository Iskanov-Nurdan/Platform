from django.db import migrations

ROLES = [("owner", "Главный администратор"), ("buyer", "Покупатель"), ("seller", "Продавец")]


def seed(apps, schema_editor):
    Role = apps.get_model("accounts", "Role")
    for code, name in ROLES:
        Role.objects.update_or_create(code=code, defaults={"name": name})


class Migration(migrations.Migration):
    dependencies = [("accounts", "0003_userprofile_policy_accepted_at")]
    operations = [migrations.RunPython(seed, migrations.RunPython.noop)]

from django.db import migrations

VALUES = {
    "free": dict(price_year_som=0, max_input_chars=20_000, exports_per_month=30, max_org_users=1),
    "pro": dict(price_year_som=4900, max_input_chars=200_000, exports_per_month=1000, max_org_users=1),
    "school": dict(price_year_som=0, max_input_chars=200_000, exports_per_month=10_000, max_org_users=100),
}


def forward(apps, schema_editor):
    Plan = apps.get_model("billing", "Plan")
    for code, vals in VALUES.items():
        Plan.objects.filter(code=code).update(**vals)


class Migration(migrations.Migration):
    dependencies = [("billing", "0004_plan_exports_per_month_plan_max_input_chars_and_more")]
    operations = [migrations.RunPython(forward, migrations.RunPython.noop)]

from django.apps import AppConfig


class BillingConfig(AppConfig):
    name = "billing"
    verbose_name = "Тарифы и лимиты"

    def ready(self):
        from . import signals  # noqa: F401

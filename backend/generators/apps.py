from django.apps import AppConfig


class GeneratorsConfig(AppConfig):
    name = "generators"
    verbose_name = "Генерация"

    def ready(self):
        from . import types  # noqa: F401  registers built-in generator types

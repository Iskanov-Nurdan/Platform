from django.contrib import admin

from .models import GenerationJob


@admin.register(GenerationJob)
class GenerationJobAdmin(admin.ModelAdmin):
    list_display = ("created_at", "owner", "generator_type", "language", "status", "attempts", "error_code")
    list_filter = ("status", "generator_type", "language")
    search_fields = ("owner__email", "id")
    readonly_fields = [f.name for f in GenerationJob._meta.fields]

    def has_add_permission(self, request):
        return False

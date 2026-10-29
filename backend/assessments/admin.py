from django.contrib import admin

from .models import Attempt, Test


@admin.register(Test)
class TestAdmin(admin.ModelAdmin):
    list_display = ("title", "variant_label", "owner", "is_published", "published_at")
    list_filter = ("is_published",)
    search_fields = ("title", "owner__email")


@admin.register(Attempt)
class AttemptAdmin(admin.ModelAdmin):
    list_display = ("test", "user", "score", "max_score", "started_at", "submitted_at")
    search_fields = ("user__email",)

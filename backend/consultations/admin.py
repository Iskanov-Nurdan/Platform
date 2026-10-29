from django.contrib import admin

from .models import ConsultationMessage, ConsultationRequest


class MessageInline(admin.TabularInline):
    model = ConsultationMessage
    extra = 1
    fields = ("body", "is_staff", "author", "created_at")
    readonly_fields = ("created_at",)


@admin.register(ConsultationRequest)
class ConsultationAdmin(admin.ModelAdmin):
    list_display = ("subject", "category", "status", "user", "updated_at")
    list_filter = ("status", "category")
    inlines = [MessageInline]

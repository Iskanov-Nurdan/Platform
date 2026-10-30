from django.contrib import admin

from .models import Payment, PaymentEvent


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ("created_at", "user", "purpose", "plan", "course", "amount_som", "status", "paid_at")
    list_filter = ("status", "purpose")
    search_fields = ("user__email", "id")
    readonly_fields = [f.name for f in Payment._meta.fields]


@admin.register(PaymentEvent)
class PaymentEventAdmin(admin.ModelAdmin):
    list_display = ("processed_at", "provider", "event_id")
    readonly_fields = ("provider", "event_id", "payload", "processed_at")

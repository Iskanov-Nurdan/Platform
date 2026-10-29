from django.contrib import admin

from .models import Plan, Subscription, UsageLedger


@admin.register(Plan)
class PlanAdmin(admin.ModelAdmin):
    list_display = ("code", "name_ru", "monthly_generations", "price_som", "is_public", "order")
    list_editable = ("monthly_generations", "price_som", "is_public", "order")


@admin.register(Subscription)
class SubscriptionAdmin(admin.ModelAdmin):
    list_display = ("user", "plan", "starts_at", "ends_at")
    list_filter = ("plan",)
    search_fields = ("user__email",)


@admin.register(UsageLedger)
class UsageLedgerAdmin(admin.ModelAdmin):
    list_display = ("created_at", "user", "kind", "amount", "generator_type", "job_id")
    list_filter = ("kind", "generator_type")
    search_fields = ("user__email", "job_id")

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

from django.contrib import admin

from .models import Expense, MarketplaceSettings, Payout, Sale, SellerSubscription


@admin.register(MarketplaceSettings)
class SettingsAdmin(admin.ModelAdmin):
    list_display = ["commission_percent", "seller_fee_som", "updated_at"]


@admin.register(SellerSubscription)
class SellerSubscriptionAdmin(admin.ModelAdmin):
    list_display = ["user", "ends_at"]
    search_fields = ["user__email"]


@admin.register(Sale)
class SaleAdmin(admin.ModelAdmin):
    list_display = ["course_title", "seller", "buyer", "amount_som", "commission_som", "seller_amount_som", "created_at"]
    readonly_fields = [f.name for f in Sale._meta.fields]


@admin.register(Payout)
class PayoutAdmin(admin.ModelAdmin):
    list_display = ["seller", "amount_som", "note", "created_at"]


@admin.register(Expense)
class ExpenseAdmin(admin.ModelAdmin):
    list_display = ["title", "amount_som", "spent_on"]

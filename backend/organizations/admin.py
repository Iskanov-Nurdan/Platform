from django.contrib import admin

from .models import Invite, Membership, Organization


class MembershipInline(admin.TabularInline):
    model = Membership
    extra = 0


@admin.register(Organization)
class OrganizationAdmin(admin.ModelAdmin):
    list_display = ("name", "plan", "seats")
    inlines = [MembershipInline]


admin.site.register(Invite)

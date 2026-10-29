from django.contrib import admin

from .models import Document, DocumentVersion, Folder, Template


class VersionInline(admin.TabularInline):
    model = DocumentVersion
    extra = 0
    fields = ("number", "title", "note", "created_by", "created_at")
    readonly_fields = fields
    can_delete = False


@admin.register(Document)
class DocumentAdmin(admin.ModelAdmin):
    list_display = ("title", "doc_type", "language", "owner", "current_version", "is_deleted", "updated_at")
    list_filter = ("doc_type", "language", "is_deleted")
    search_fields = ("title", "owner__email")
    readonly_fields = ("current_version", "source_job_id", "created_at", "updated_at")
    inlines = [VersionInline]


@admin.register(Folder)
class FolderAdmin(admin.ModelAdmin):
    list_display = ("name", "owner", "created_at")


@admin.register(Template)
class TemplateAdmin(admin.ModelAdmin):
    list_display = ("title", "doc_type", "owner", "is_institution")
    list_filter = ("doc_type", "is_institution")

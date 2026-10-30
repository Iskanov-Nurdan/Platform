from django.contrib import admin

from .models import LibraryItem


@admin.register(LibraryItem)
class LibraryItemAdmin(admin.ModelAdmin):
    list_display = ("title", "doc_type", "subject", "grade", "status", "author", "copies")
    list_filter = ("status", "doc_type")

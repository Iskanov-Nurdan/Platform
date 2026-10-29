from django.contrib import admin

from .models import LessonModel


@admin.register(LessonModel)
class LessonModelAdmin(admin.ModelAdmin):
    list_display = ("code", "name_ru", "name_ky", "is_active", "order")
    list_editable = ("is_active", "order")

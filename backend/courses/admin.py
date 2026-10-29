from django.contrib import admin

from .models import Assignment, Certificate, Course, CourseAccess, CourseModule, Enrollment, Lesson


class ModuleInline(admin.TabularInline):
    model = CourseModule
    extra = 0


@admin.register(Course)
class CourseAdmin(admin.ModelAdmin):
    list_display = ("title_ru", "slug", "access", "price_som", "teacher", "is_published", "order")
    list_filter = ("access", "is_published")
    list_editable = ("is_published", "order")
    inlines = [ModuleInline]


@admin.register(Lesson)
class LessonAdmin(admin.ModelAdmin):
    list_display = ("title_ru", "module", "order")


admin.site.register(Assignment)
admin.site.register(Enrollment)
admin.site.register(CourseAccess)
admin.site.register(Certificate)

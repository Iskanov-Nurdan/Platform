from django import forms
from django.contrib import admin

from .calendar import parse_topics
from .models import CalendarPlan, LessonModel


@admin.register(LessonModel)
class LessonModelAdmin(admin.ModelAdmin):
    list_display = ("code", "name_ru", "name_ky", "is_active", "order")
    list_editable = ("is_active", "order")


class CalendarPlanForm(forms.ModelForm):
    text = forms.CharField(
        label="Темы текстом", required=False, widget=forms.Textarea(attrs={"rows": 16, "cols": 90}),
        help_text="Одна тема — одна строка. Строка «1-чейрек» / «II четверть» начинает четверть, «(2 саат)» в конце — часы. "
                  "Если заполнено, заменяет поле «темы».",
    )

    class Meta:
        model = CalendarPlan
        fields = ["owner", "subject", "grade", "language", "academic_year", "text", "topics"]

    def clean(self):
        data = super().clean()
        if (data.get("text") or "").strip():
            data["topics"] = parse_topics(data["text"])
        if not data.get("topics"):
            raise forms.ValidationError("Добавьте хотя бы одну тему.")
        return data


@admin.register(CalendarPlan)
class CalendarPlanAdmin(admin.ModelAdmin):
    form = CalendarPlanForm
    list_display = ("subject", "grade", "language", "academic_year", "owner", "topics_count")
    list_filter = ("grade", "language")
    search_fields = ("subject",)
    raw_id_fields = ("owner",)

    @admin.display(description="тем")
    def topics_count(self, obj):
        return len(obj.topics or [])

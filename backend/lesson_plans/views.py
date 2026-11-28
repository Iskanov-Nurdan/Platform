from django.shortcuts import get_object_or_404
from rest_framework import serializers, status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .calendar import normalize_topics, parse_topics, plans_for, subjects_for
from .models import GRADES, CalendarPlan

GRADE_VALUES = {g for g, _ in GRADES}


class CalendarPlanSerializer(serializers.ModelSerializer):
    text = serializers.CharField(write_only=True, required=False, allow_blank=True, max_length=30000)
    topics = serializers.JSONField(required=False)

    class Meta:
        model = CalendarPlan
        fields = ["id", "subject", "grade", "language", "academic_year", "topics", "text"]

    def validate(self, attrs):
        text = attrs.pop("text", None)
        if text and text.strip():
            attrs["topics"] = parse_topics(text)
        elif "topics" in attrs:
            attrs["topics"] = normalize_topics(attrs["topics"])
        if (self.instance is None or "topics" in attrs) and not attrs.get("topics"):
            raise serializers.ValidationError({"text": "Темалар табылган жок: бир сапка бир тема жазыңыз. / Темы не найдены: одна тема — одна строка."})
        if "subject" in attrs:
            attrs["subject"] = attrs["subject"].strip()
        return attrs


@api_view(["GET", "POST"])
def calendar_plans(request):
    if request.method == "POST":
        s = CalendarPlanSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        plan = s.save(owner=request.user)
        return Response(CalendarPlanSerializer(plan).data, status=status.HTTP_201_CREATED)
    grade = str(request.query_params.get("grade", "")).strip()
    if grade not in GRADE_VALUES:
        return Response({"grade": "1–11"}, status=400)
    subject = (request.query_params.get("subject") or "").strip() or None
    return Response({"subjects": subjects_for(request.user, grade), "plans": plans_for(request.user, grade, subject)})


@api_view(["PATCH", "DELETE"])
def calendar_plan_detail(request, pk):
    plan = get_object_or_404(CalendarPlan, pk=pk, owner=request.user)
    if request.method == "DELETE":
        plan.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
    s = CalendarPlanSerializer(plan, data=request.data, partial=True)
    s.is_valid(raise_exception=True)
    s.save()
    return Response(CalendarPlanSerializer(plan).data)

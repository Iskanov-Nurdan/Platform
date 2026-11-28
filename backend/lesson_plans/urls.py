from django.urls import path

from . import views

urlpatterns = [
    path("calendar-plans/", views.calendar_plans),
    path("calendar-plans/<uuid:pk>/", views.calendar_plan_detail),
]

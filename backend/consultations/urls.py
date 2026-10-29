from django.urls import path

from . import views

urlpatterns = [
    path("consultations/", views.consultations),
    path("consultations/<uuid:pk>/", views.consultation_detail),
    path("consultations/<uuid:pk>/messages/", views.add_message),
    path("consultations/<uuid:pk>/status/", views.set_status),
    path("media-literacy/", views.materials),
]

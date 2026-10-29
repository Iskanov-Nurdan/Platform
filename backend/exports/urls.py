from django.urls import path

from . import views

urlpatterns = [path("documents/<uuid:pk>/export/", views.export_document)]

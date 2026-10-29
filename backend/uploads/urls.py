from django.urls import path

from . import views

urlpatterns = [path("uploads/", views.create_upload), path("uploads/<uuid:pk>/", views.upload_detail)]

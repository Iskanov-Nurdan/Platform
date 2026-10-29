from django.urls import path

from . import views

urlpatterns = [
    path("notifications/", views.list_notifications),
    path("notifications/read-all/", views.mark_all_read),
    path("notifications/<uuid:pk>/read/", views.mark_read),
]

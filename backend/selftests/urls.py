from django.urls import path

from . import views

urlpatterns = [
    path("self-tests/", views.list_tests),
    path("self-tests/history/", views.history),
    path("self-tests/<str:code>/", views.test_questions),
    path("self-tests/<str:code>/submit/", views.submit),
]

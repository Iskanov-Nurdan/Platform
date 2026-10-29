from django.urls import path

from . import views

urlpatterns = [
    path("tests/", views.tests_of_document),
    path("tests/publish/", views.publish_test),
    path("tests/<uuid:pk>/", views.test_detail),
    path("tests/<uuid:pk>/attempts/", views.test_attempts),
    path("tests/<uuid:pk>/attempts/export/", views.export_attempts),
    path("test-attempts/", views.attempts),
    path("test-attempts/<uuid:pk>/", views.attempt_detail),
    path("test-attempts/<uuid:pk>/submit/", views.submit),
    path("test-attempts/<uuid:pk>/review/", views.review),
]

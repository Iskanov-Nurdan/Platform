from django.urls import path

from . import views

urlpatterns = [
    path("documents/<uuid:pk>/publish-to-library/", views.publish),
    path("library/", views.catalog),
    path("library/mine/", views.mine),
    path("library/moderation/", views.moderation),
    path("library/<uuid:pk>/", views.detail),
    path("library/<uuid:pk>/copy/", views.copy),
    path("library/<uuid:pk>/moderate/", views.moderate),
]

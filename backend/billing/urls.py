from django.urls import path

from . import views

urlpatterns = [
    path("subscriptions/me/", views.subscription_me),
    path("plans/", views.plans),
]

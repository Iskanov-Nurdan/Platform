from django.urls import path

from . import views

urlpatterns = [
    path("organizations/", views.create_org),
    path("organizations/my/", views.my_org),
    path("organizations/<uuid:pk>/invites/", views.create_invite),
    path("organizations/<uuid:pk>/members/", views.members),
    path("organizations/<uuid:pk>/members/<uuid:user_id>/", views.remove_member),
    path("organizations/<uuid:pk>/usage/", views.usage),
    path("invites/<str:code>/accept/", views.accept_invite),
]

from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from . import views

auth_urls = [
    path("register/", views.RegisterView.as_view()),
    path("login/", views.LoginView.as_view()),
    path("refresh/", TokenRefreshView.as_view()),
    path("password-reset/", views.PasswordResetView.as_view()),
    path("password-reset/confirm/", views.PasswordResetConfirmView.as_view()),
]

user_urls = [
    path("me/", views.MeView.as_view()),
    path("me/password/", views.ChangePasswordView.as_view()),
    path("me/export/", views.ExportMyDataView.as_view()),
]

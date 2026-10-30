from django.urls import path

from . import views

urlpatterns = [
    path("payments/", views.payments),
    path("payments/checkout/", views.checkout),
    path("payments/webhook/<str:provider>/", views.webhook),
    path("payments/demo/<uuid:pk>/simulate/", views.simulate),
    path("payments/<uuid:pk>/", views.payment_detail),
]

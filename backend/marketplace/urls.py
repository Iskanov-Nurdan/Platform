from django.urls import path

from . import views

urlpatterns = [
    path("seller/me/", views.seller_me),
    path("seller/courses/", views.seller_courses),
    path("seller/courses/<slug:slug>/", views.seller_course),
    path("seller/courses/<slug:slug>/lessons/", views.seller_add_lesson),
    path("seller/lessons/<uuid:pk>/", views.seller_delete_lesson),
    path("seller/sales/", views.seller_sales),
    path("owner/users/", views.owner_users),
    path("owner/users/<uuid:pk>/", views.owner_user),
    path("owner/settings/", views.owner_settings),
    path("owner/finance/", views.owner_finance),
    path("owner/sales/", views.owner_sales),
    path("owner/payouts/", views.owner_payouts),
    path("owner/expenses/", views.owner_expenses),
    path("owner/expenses/<uuid:pk>/", views.owner_expense),
]

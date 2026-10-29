from django.urls import path

from . import views

urlpatterns = [
    path("courses/", views.catalog),
    path("courses/my/", views.my_courses),
    path("courses/<slug:slug>/", views.course_detail),
    path("courses/<slug:slug>/enroll/", views.enroll),
    path("courses/<slug:slug>/lessons/<uuid:pk>/", views.lesson_detail),
    path("courses/<slug:slug>/submissions/", views.course_submissions),
    path("courses/<slug:slug>/certificate/", views.certificate),
    path("lessons/<uuid:pk>/complete/", views.lesson_complete),
    path("assignments/<uuid:pk>/submit/", views.submit_assignment),
    path("submissions/<uuid:pk>/grade/", views.grade_submission),
    path("certificates/<str:number>/verify/", views.verify_certificate),
]

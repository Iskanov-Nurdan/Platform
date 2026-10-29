from django.urls import path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("generation-jobs", views.GenerationJobViewSet, basename="generation-job")

urlpatterns = [
    path("generators/", views.generators_list),
    path("documents/<uuid:pk>/regenerate/", views.regenerate),
] + router.urls

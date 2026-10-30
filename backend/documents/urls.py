from django.urls import path
from rest_framework.routers import DefaultRouter

from . import extras

from .views import DocumentViewSet, FolderViewSet

router = DefaultRouter(trailing_slash=True)
router.register("documents", DocumentViewSet, basename="document")
router.register("folders", FolderViewSet, basename="folder")
urlpatterns = [
    path("documents/<uuid:pk>/save-as-template/", extras.save_as_template),
    path("documents/<uuid:pk>/versions/compare/", extras.compare_versions),
    path("documents/<uuid:pk>/feedback/", extras.feedback),
    path("templates/", extras.templates),
    path("templates/<uuid:pk>/", extras.delete_template),
    path("templates/<uuid:pk>/create-document/", extras.template_create_document),
    path("generator-presets/", extras.presets),
    path("generator-presets/<uuid:pk>/", extras.delete_preset),
    path("favorites/", extras.favorites),
    path("favorites/<str:code>/", extras.delete_favorite),
] + router.urls

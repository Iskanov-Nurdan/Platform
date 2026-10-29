from rest_framework.routers import DefaultRouter

from .views import DocumentViewSet, FolderViewSet

router = DefaultRouter(trailing_slash=True)
router.register("documents", DocumentViewSet, basename="document")
router.register("folders", FolderViewSet, basename="folder")
urlpatterns = router.urls

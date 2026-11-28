from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

from accounts.urls import auth_urls, user_urls
from accounts.views import PrivacyPolicyView
from common.views import health

api_v1 = [
    path("health/", health),
    path("privacy-policy/", PrivacyPolicyView.as_view()),
    path("auth/", include(auth_urls)),
    path("users/", include(user_urls)),
    path("", include("generators.urls")),
    path("", include("exports.urls")),
    path("", include("documents.urls")),
    path("", include("billing.urls")),
    path("", include("assessments.urls")),
    path("", include("analytics.urls")),
    path("", include("uploads.urls")),
    path("", include("selftests.urls")),
    path("", include("notifications.urls")),
    path("", include("consultations.urls")),
    path("", include("courses.urls")),
    path("", include("payments.urls")),
    path("", include("organizations.urls")),
    path("", include("library.urls")),
    path("", include("marketplace.urls")),
    path("", include("lesson_plans.urls")),
    path("schema/", SpectacularAPIView.as_view(), name="schema"),
    path("docs/", SpectacularSwaggerView.as_view(url_name="schema")),
]

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/", include(api_v1)),
]

admin.site.site_header = "Конструктивный учитель — администрирование"
admin.site.site_title = "Конструктивный учитель"
admin.site.index_title = "Панель управления"

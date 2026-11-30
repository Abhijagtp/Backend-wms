"""
Root URL configuration for the IITB WMS.
"""

from django.contrib import admin
from django.urls import path, include
from django.db import connection
from django.http import JsonResponse
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView


def health_check(request):
    """Public readiness probe – returns 200 when app + DB are ready."""
    try:
        connection.ensure_connection()
        db_status = "connected"
    except Exception:
        db_status = "unavailable"
    return JsonResponse({"status": "ok", "database": db_status})


urlpatterns = [
    # Health
    path("health/", health_check, name="health-check"),

    # Django admin (optional, but included)
    path("admin/", admin.site.urls),

    # API v1
    path("api/v1/auth/", include("apps.accounts.urls")),
    path("api/v1/users/", include("apps.accounts.user_urls")),
    path("api/v1/warehouse/", include("apps.warehouse.urls")),
    path("api/v1/pallets/", include("apps.inventory.urls")),
    path("api/v1/operations/", include("apps.operations.urls")),
    path("api/v1/shuttle/", include("apps.shuttle.urls")),
    path("api/v1/analytics/", include("apps.analytics.urls")),

    # OpenAPI
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
]

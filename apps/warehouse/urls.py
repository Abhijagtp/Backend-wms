"""Warehouse URL patterns – /api/v1/warehouse/"""

from django.urls import path
from .views import (
    WarehouseMapView,
    LocationListView,
    LocationDetailView,
    LocationPalletView,
)

urlpatterns = [
    path("map/", WarehouseMapView.as_view(), name="warehouse-map"),
    path("locations/", LocationListView.as_view(), name="location-list"),
    path(
        "locations/<str:code>/",
        LocationDetailView.as_view(),
        name="location-detail",
    ),
    path(
        "locations/<str:code>/pallet/",
        LocationPalletView.as_view(),
        name="location-pallet",
    ),
]

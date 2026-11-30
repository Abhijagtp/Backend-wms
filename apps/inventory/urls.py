"""Inventory URL patterns – /api/v1/pallets/"""

from django.urls import path
from .views import (
    PalletListView,
    PalletDetailView,
    PalletByNumberView,
    PalletByBarcodeView,
)

urlpatterns = [
    path("", PalletListView.as_view(), name="pallet-list"),
    path("<uuid:pk>/", PalletDetailView.as_view(), name="pallet-detail"),
    path(
        "by-number/<str:pallet_number>/",
        PalletByNumberView.as_view(),
        name="pallet-by-number",
    ),
    path(
        "by-barcode/<str:barcode>/",
        PalletByBarcodeView.as_view(),
        name="pallet-by-barcode",
    ),
]

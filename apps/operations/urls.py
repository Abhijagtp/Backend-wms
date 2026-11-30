"""Operations URL patterns – /api/v1/operations/"""

from django.urls import path
from .views import (
    LoadPalletView,
    UnloadPalletView,
    OperationListView,
    OperationDetailView,
)

urlpatterns = [
    path("load/", LoadPalletView.as_view(), name="operation-load"),
    path("unload/", UnloadPalletView.as_view(), name="operation-unload"),
    path("", OperationListView.as_view(), name="operation-list"),
    path("<uuid:pk>/", OperationDetailView.as_view(), name="operation-detail"),
]

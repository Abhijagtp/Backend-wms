"""Analytics URL patterns – /api/v1/analytics/"""

from django.urls import path
from .views import OverviewView, OccupancyHistoryView, InventorySummaryView

urlpatterns = [
    path("overview/", OverviewView.as_view(), name="analytics-overview"),
    path(
        "occupancy-history/",
        OccupancyHistoryView.as_view(),
        name="analytics-occupancy-history",
    ),
    path(
        "inventory-summary/",
        InventorySummaryView.as_view(),
        name="analytics-inventory-summary",
    ),
]

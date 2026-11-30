"""Shuttle URL patterns – /api/v1/shuttle/"""

from django.urls import path
from .views import ShuttleListView, ShuttleStatusView

urlpatterns = [
    path("", ShuttleListView.as_view(), name="shuttle-list"),
    path("status/", ShuttleStatusView.as_view(), name="shuttle-status"),
]

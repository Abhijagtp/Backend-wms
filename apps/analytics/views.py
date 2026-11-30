"""
Analytics views.
"""

from rest_framework.views import APIView
from drf_spectacular.utils import extend_schema

from apps.common.permissions import IsAuditorOrAdmin
from apps.common.utils import success_response
from .services import get_overview, get_occupancy_history, get_inventory_summary


class OverviewView(APIView):
    permission_classes = [IsAuditorOrAdmin]

    @extend_schema(tags=["Analytics"])
    def get(self, request):
        return success_response(data=get_overview())


class OccupancyHistoryView(APIView):
    permission_classes = [IsAuditorOrAdmin]

    @extend_schema(tags=["Analytics"])
    def get(self, request):
        days = int(request.query_params.get("days", 7))
        days = min(max(days, 1), 90)
        return success_response(data=get_occupancy_history(days))


class InventorySummaryView(APIView):
    permission_classes = [IsAuditorOrAdmin]

    @extend_schema(tags=["Analytics"])
    def get(self, request):
        return success_response(data=get_inventory_summary())

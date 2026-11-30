"""
Warehouse views.
"""

from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from drf_spectacular.utils import extend_schema

from apps.common.permissions import IsAuthenticatedUser
from apps.common.utils import success_response, error_response
from .models import WarehouseLocation
from .serializers import WarehouseLocationSerializer, LocationDetailSerializer
from .services import get_warehouse_summary
from apps.inventory.models import Pallet
from apps.inventory.serializers import PalletSerializer


class WarehouseMapView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(tags=["Warehouse"])
    def get(self, request):
        locations = WarehouseLocation.objects.prefetch_related("pallets").all()
        summary = get_warehouse_summary()
        serializer = WarehouseLocationSerializer(locations, many=True)
        return success_response(
            data={
                **summary,
                "locations": serializer.data,
            }
        )


class LocationListView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(tags=["Warehouse"])
    def get(self, request):
        locations = WarehouseLocation.objects.prefetch_related("pallets").all()
        serializer = LocationDetailSerializer(locations, many=True)
        return success_response(data=serializer.data)


class LocationDetailView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(tags=["Warehouse"])
    def get(self, request, code):
        try:
            location = WarehouseLocation.objects.prefetch_related(
                "pallets"
            ).get(code=code.upper())
        except WarehouseLocation.DoesNotExist:
            return error_response(
                f"Location '{code}' not found.", status_code=404
            )
        serializer = LocationDetailSerializer(location)
        return success_response(data=serializer.data)


class LocationPalletView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(tags=["Warehouse"])
    def get(self, request, code):
        try:
            location = WarehouseLocation.objects.get(code=code.upper())
        except WarehouseLocation.DoesNotExist:
            return error_response(
                f"Location '{code}' not found.", status_code=404
            )
        pallet = Pallet.objects.filter(
            location=location, status="IN_STORAGE"
        ).select_related("location", "created_by", "loaded_by", "unloaded_by").first()
        if not pallet:
            return success_response(
                data=None, message="No pallet at this location."
            )
        return success_response(data=PalletSerializer(pallet).data)

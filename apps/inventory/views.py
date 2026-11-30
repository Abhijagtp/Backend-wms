"""
Inventory views.
"""

from rest_framework.views import APIView
from rest_framework.generics import ListAPIView, RetrieveAPIView
from rest_framework.permissions import IsAuthenticated
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.filters import SearchFilter, OrderingFilter
from drf_spectacular.utils import extend_schema

from apps.common.utils import success_response, error_response
from .models import Pallet
from .serializers import PalletSerializer


class PalletListView(ListAPIView):
    """List pallets with filtering, search and pagination."""

    permission_classes = [IsAuthenticated]
    serializer_class = PalletSerializer
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ["status", "location__code"]
    search_fields = ["pallet_number", "barcode", "product_name"]
    ordering_fields = ["created_at", "pallet_number", "product_name"]
    ordering = ["-created_at"]

    def get_queryset(self):
        return Pallet.objects.select_related(
            "location", "created_by", "loaded_by", "unloaded_by"
        ).all()


class PalletDetailView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(tags=["Inventory"])
    def get(self, request, pk):
        try:
            pallet = Pallet.objects.select_related(
                "location", "created_by", "loaded_by", "unloaded_by"
            ).get(pk=pk)
        except (Pallet.DoesNotExist, ValueError):
            return error_response("Pallet not found.", status_code=404)
        return success_response(data=PalletSerializer(pallet).data)


class PalletByNumberView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(tags=["Inventory"])
    def get(self, request, pallet_number):
        try:
            pallet = Pallet.objects.select_related(
                "location", "created_by", "loaded_by", "unloaded_by"
            ).get(pallet_number=pallet_number)
        except Pallet.DoesNotExist:
            return error_response("Pallet not found.", status_code=404)
        return success_response(data=PalletSerializer(pallet).data)


class PalletByBarcodeView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(tags=["Inventory"])
    def get(self, request, barcode):
        try:
            pallet = Pallet.objects.select_related(
                "location", "created_by", "loaded_by", "unloaded_by"
            ).get(barcode=barcode)
        except Pallet.DoesNotExist:
            return error_response("Pallet not found.", status_code=404)
        return success_response(data=PalletSerializer(pallet).data)

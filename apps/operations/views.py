"""
Operations views – Load / Unload / History.
"""

from rest_framework.views import APIView
from rest_framework.generics import ListAPIView, RetrieveAPIView
from rest_framework.permissions import IsAuthenticated
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.filters import SearchFilter, OrderingFilter
from drf_spectacular.utils import extend_schema

from apps.common.permissions import IsTechnicianOrAdmin
from apps.common.utils import success_response, error_response
from .models import WarehouseOperation
from .serializers import (
    LoadPalletSerializer,
    UnloadPalletSerializer,
    TransferPalletSerializer,
    OperationSerializer,
)
from .services import load_pallet, unload_pallet, transfer_pallet, OperationError


class LoadPalletView(APIView):
    permission_classes = [IsTechnicianOrAdmin]

    @extend_schema(tags=["Operations"], request=LoadPalletSerializer)
    def post(self, request):
        serializer = LoadPalletSerializer(data=request.data)
        if not serializer.is_valid():
            return error_response(
                "Validation error.", errors=serializer.errors, status_code=400
            )
        try:
            result = load_pallet(
                pallet_number=serializer.validated_data["pallet_number"],
                barcode=serializer.validated_data["barcode"],
                product_name=serializer.validated_data["product_name"],
                quantity=serializer.validated_data["quantity"],
                destination_location_code=serializer.validated_data[
                    "destination_location"
                ],
                user=request.user,
            )
        except OperationError as e:
            return error_response(e.message, status_code=e.status_code)
        return success_response(
            data=result,
            message="Pallet loaded successfully.",
            status_code=201,
        )


class UnloadPalletView(APIView):
    permission_classes = [IsTechnicianOrAdmin]

    @extend_schema(tags=["Operations"], request=UnloadPalletSerializer)
    def post(self, request):
        serializer = UnloadPalletSerializer(data=request.data)
        if not serializer.is_valid():
            return error_response(
                "Validation error.", errors=serializer.errors, status_code=400
            )
        try:
            result = unload_pallet(
                location_code=serializer.validated_data["location"],
                user=request.user,
            )
        except OperationError as e:
            return error_response(e.message, status_code=e.status_code)
        return success_response(
            data=result,
            message="Pallet unloaded successfully.",
        )


class TransferPalletView(APIView):
    permission_classes = [IsTechnicianOrAdmin]

    @extend_schema(tags=["Operations"], request=TransferPalletSerializer)
    def post(self, request):
        serializer = TransferPalletSerializer(data=request.data)
        if not serializer.is_valid():
            return error_response(
                "Validation error.", errors=serializer.errors, status_code=400
            )
        try:
            result = transfer_pallet(
                pallet_number=serializer.validated_data["pallet_number"],
                source_location_code=serializer.validated_data["source_location"],
                destination_location_code=serializer.validated_data[
                    "destination_location"
                ],
                user=request.user,
            )
        except OperationError as e:
            return error_response(e.message, status_code=e.status_code)
        return success_response(
            data=result,
            message="Pallet transferred successfully.",
        )


class OperationListView(ListAPIView):
    """List operation history with filtering and pagination."""

    permission_classes = [IsAuthenticated]
    serializer_class = OperationSerializer
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = [
        "operation_type",
        "performed_by__username",
        "source_location__code",
        "destination_location__code",
    ]
    search_fields = ["pallet__pallet_number", "notes"]
    ordering_fields = ["created_at"]
    ordering = ["-created_at"]

    def get_queryset(self):
        return WarehouseOperation.objects.select_related(
            "pallet", "source_location", "destination_location", "performed_by"
        ).all()


class OperationDetailView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(tags=["Operations"])
    def get(self, request, pk):
        try:
            op = WarehouseOperation.objects.select_related(
                "pallet",
                "source_location",
                "destination_location",
                "performed_by",
            ).get(pk=pk)
        except (WarehouseOperation.DoesNotExist, ValueError):
            return error_response("Operation not found.", status_code=404)
        return success_response(data=OperationSerializer(op).data)

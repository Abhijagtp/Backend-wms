"""
Operations serializers.
"""

from rest_framework import serializers

from .models import WarehouseOperation


class LoadPalletSerializer(serializers.Serializer):
    pallet_number = serializers.CharField(max_length=50)
    barcode = serializers.CharField(max_length=100)
    product_name = serializers.CharField(max_length=255)
    quantity = serializers.IntegerField(min_value=1)
    destination_location = serializers.CharField(max_length=5)


class UnloadPalletSerializer(serializers.Serializer):
    location = serializers.CharField(max_length=5)


class OperationSerializer(serializers.ModelSerializer):
    pallet_number = serializers.CharField(
        source="pallet.pallet_number", read_only=True
    )
    source_location_code = serializers.CharField(
        source="source_location.code", read_only=True, default=None
    )
    destination_location_code = serializers.CharField(
        source="destination_location.code", read_only=True, default=None
    )
    performed_by_username = serializers.CharField(
        source="performed_by.username", read_only=True, default=None
    )

    class Meta:
        model = WarehouseOperation
        fields = [
            "id",
            "operation_type",
            "pallet_number",
            "source_location_code",
            "destination_location_code",
            "performed_by_username",
            "status",
            "notes",
            "created_at",
        ]
        read_only_fields = fields

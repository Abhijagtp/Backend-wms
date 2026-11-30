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


class TransferPalletSerializer(serializers.Serializer):
    pallet_number = serializers.CharField(max_length=50)
    source_location = serializers.CharField(max_length=5)
    destination_location = serializers.CharField(max_length=5)


class OperationSerializer(serializers.ModelSerializer):
    pallet_number = serializers.SerializerMethodField()
    barcode = serializers.SerializerMethodField()
    product_name = serializers.SerializerMethodField()
    quantity = serializers.SerializerMethodField()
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
            "barcode",
            "product_name",
            "quantity",
            "source_location_code",
            "destination_location_code",
            "performed_by_username",
            "status",
            "notes",
            "created_at",
        ]
        read_only_fields = fields

    def get_pallet_number(self, obj):
        return obj.pallet_number or obj.pallet.pallet_number

    def get_barcode(self, obj):
        return obj.barcode or obj.pallet.barcode

    def get_product_name(self, obj):
        return obj.product_name or obj.pallet.product_name

    def get_quantity(self, obj):
        return obj.quantity if obj.quantity is not None else obj.pallet.quantity

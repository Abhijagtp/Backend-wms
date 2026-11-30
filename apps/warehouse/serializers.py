"""
Warehouse serializers.
"""

from rest_framework import serializers

from .models import WarehouseLocation
from apps.inventory.models import Pallet


class PalletBriefSerializer(serializers.ModelSerializer):
    class Meta:
        model = Pallet
        fields = ["pallet_number", "product_name", "quantity"]


class WarehouseLocationSerializer(serializers.ModelSerializer):
    type = serializers.SerializerMethodField()
    status = serializers.SerializerMethodField()
    pallet = serializers.SerializerMethodField()

    class Meta:
        model = WarehouseLocation
        fields = ["code", "type", "status", "pallet"]

    def get_type(self, obj):
        return "TRANSFER" if obj.is_transfer_point else "STORAGE"

    def get_status(self, obj):
        if obj.is_transfer_point:
            return "TRANSFER_POINT"
        # Check if occupied – we prefetch active pallets
        active_pallets = [
            p for p in obj.pallets.all() if p.status == "IN_STORAGE"
        ]
        return "OCCUPIED" if active_pallets else "FREE"

    def get_pallet(self, obj):
        if obj.is_transfer_point:
            return None
        active_pallets = [
            p for p in obj.pallets.all() if p.status == "IN_STORAGE"
        ]
        if active_pallets:
            return PalletBriefSerializer(active_pallets[0]).data
        return None


class LocationDetailSerializer(serializers.ModelSerializer):
    type = serializers.SerializerMethodField()
    is_occupied = serializers.SerializerMethodField()
    pallet = serializers.SerializerMethodField()

    class Meta:
        model = WarehouseLocation
        fields = [
            "id",
            "code",
            "row_number",
            "column_label",
            "type",
            "is_active",
            "is_occupied",
            "pallet",
            "created_at",
            "updated_at",
        ]

    def get_type(self, obj):
        return "TRANSFER" if obj.is_transfer_point else "STORAGE"

    def get_is_occupied(self, obj):
        if obj.is_transfer_point:
            return False
        return obj.pallets.filter(status="IN_STORAGE").exists()

    def get_pallet(self, obj):
        if obj.is_transfer_point:
            return None
        pallet = obj.pallets.filter(status="IN_STORAGE").first()
        if pallet:
            from apps.inventory.serializers import PalletSerializer
            return PalletSerializer(pallet).data
        return None

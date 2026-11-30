"""
Inventory serializers.
"""

from rest_framework import serializers

from .models import Pallet


class PalletSerializer(serializers.ModelSerializer):
    location_code = serializers.CharField(
        source="location.code", read_only=True, default=None
    )
    created_by_username = serializers.CharField(
        source="created_by.username", read_only=True, default=None
    )
    loaded_by_username = serializers.SerializerMethodField()
    unloaded_by_username = serializers.CharField(
        source="unloaded_by.username", read_only=True, default=None
    )

    class Meta:
        model = Pallet
        fields = [
            "id",
            "pallet_number",
            "barcode",
            "product_name",
            "quantity",
            "location_code",
            "status",
            "created_by_username",
            "loaded_by_username",
            "unloaded_by_username",
            "loaded_at",
            "unloaded_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_loaded_by_username(self, obj):
        if obj.loaded_by:
            return obj.loaded_by.username
        if obj.created_by:
            return obj.created_by.username
        return None

"""
Analytics serializers.
"""

from rest_framework import serializers

from .models import OccupancySnapshot


class OccupancySnapshotSerializer(serializers.ModelSerializer):
    class Meta:
        model = OccupancySnapshot
        fields = [
            "id",
            "snapshot_date",
            "occupied_count",
            "free_count",
            "total_capacity",
            "created_at",
        ]
        read_only_fields = fields


class OverviewSerializer(serializers.Serializer):
    total_capacity = serializers.IntegerField()
    occupied = serializers.IntegerField()
    free = serializers.IntegerField()
    occupancy_percentage = serializers.FloatField()
    total_active_pallets = serializers.IntegerField()
    total_quantity = serializers.IntegerField()
    shuttle_status = serializers.CharField()


class InventorySummarySerializer(serializers.Serializer):
    total_pallets_in_storage = serializers.IntegerField()
    total_pallets_unloaded = serializers.IntegerField()
    total_quantity_in_storage = serializers.IntegerField()
    products = serializers.ListField()

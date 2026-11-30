"""
Shuttle serializers.
"""

from rest_framework import serializers

from .models import Shuttle


class ShuttleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Shuttle
        fields = ["identifier", "status", "battery_percentage"]
        read_only_fields = fields

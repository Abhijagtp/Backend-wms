"""
Shuttle model.
"""

from django.db import models


class ShuttleStatus(models.TextChoices):
    IDLE = "IDLE", "Idle"
    BUSY = "BUSY", "Busy"
    MAINTENANCE = "MAINTENANCE", "Maintenance"
    OFFLINE = "OFFLINE", "Offline"


class Shuttle(models.Model):
    identifier = models.CharField(max_length=50, unique=True)
    status = models.CharField(
        max_length=20,
        choices=ShuttleStatus.choices,
        default=ShuttleStatus.IDLE,
    )
    battery_percentage = models.PositiveIntegerField(default=85)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.identifier

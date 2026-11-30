"""
Analytics models – OccupancySnapshot.

Each snapshot represents warehouse occupancy at the end of the recorded
calendar day. occupied_count + free_count = 24 (total storage capacity,
excluding A1 transfer point).
"""

from django.db import models


class OccupancySnapshot(models.Model):
    snapshot_date = models.DateField(unique=True, db_index=True)
    occupied_count = models.PositiveIntegerField()
    free_count = models.PositiveIntegerField()
    total_capacity = models.PositiveIntegerField(default=24)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-snapshot_date"]
        constraints = [
            models.CheckConstraint(
                check=models.Q(occupied_count__gte=0),
                name="occupied_non_negative",
            ),
            models.CheckConstraint(
                check=models.Q(free_count__gte=0),
                name="free_non_negative",
            ),
        ]

    def __str__(self):
        return f"{self.snapshot_date}: {self.occupied_count}/{self.total_capacity}"

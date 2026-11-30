"""
Warehouse models – WarehouseLocation.
"""

from django.db import models


class WarehouseLocation(models.Model):
    code = models.CharField(max_length=5, unique=True, db_index=True)
    row_number = models.PositiveIntegerField()
    column_label = models.CharField(max_length=1)
    is_transfer_point = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["column_label", "row_number"]

    def __str__(self):
        return self.code

    @property
    def is_storage(self):
        return not self.is_transfer_point

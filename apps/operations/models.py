"""
Operations model – WarehouseOperation.
"""

import uuid

from django.conf import settings
from django.db import models


class OperationType(models.TextChoices):
    LOAD = "LOAD", "Load"
    UNLOAD = "UNLOAD", "Unload"


class OperationStatus(models.TextChoices):
    COMPLETED = "COMPLETED", "Completed"
    FAILED = "FAILED", "Failed"


class WarehouseOperation(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    operation_type = models.CharField(
        max_length=10,
        choices=OperationType.choices,
        db_index=True,
    )
    pallet = models.ForeignKey(
        "inventory.Pallet",
        on_delete=models.CASCADE,
        related_name="operations",
    )
    source_location = models.ForeignKey(
        "warehouse.WarehouseLocation",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="source_operations",
    )
    destination_location = models.ForeignKey(
        "warehouse.WarehouseLocation",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="destination_operations",
    )
    performed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="performed_operations",
    )
    status = models.CharField(
        max_length=20,
        choices=OperationStatus.choices,
        default=OperationStatus.COMPLETED,
    )
    notes = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.operation_type} – {self.pallet.pallet_number}"

"""
Inventory models – Pallet.
"""

import uuid

from django.conf import settings
from django.db import models


class PalletStatus(models.TextChoices):
    IN_STORAGE = "IN_STORAGE", "In Storage"
    UNLOADED = "UNLOADED", "Unloaded"


class Pallet(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    pallet_number = models.CharField(max_length=50, unique=True, db_index=True)
    barcode = models.CharField(max_length=100, unique=True, db_index=True)
    product_name = models.CharField(max_length=255)
    quantity = models.PositiveIntegerField()
    location = models.ForeignKey(
        "warehouse.WarehouseLocation",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="pallets",
    )
    status = models.CharField(
        max_length=20,
        choices=PalletStatus.choices,
        default=PalletStatus.IN_STORAGE,
        db_index=True,
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="created_pallets",
    )
    loaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="loaded_pallets",
    )
    unloaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="unloaded_pallets",
    )
    loaded_at = models.DateTimeField(null=True, blank=True)
    unloaded_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            # Quantity must be positive
            models.CheckConstraint(
                check=models.Q(quantity__gt=0),
                name="pallet_quantity_positive",
            ),
            # At most one IN_STORAGE pallet per location
            models.UniqueConstraint(
                fields=["location"],
                condition=models.Q(status="IN_STORAGE"),
                name="unique_in_storage_pallet_per_location",
            ),
            # IN_STORAGE must have location; UNLOADED must have location=NULL
            models.CheckConstraint(
                check=(
                    models.Q(status="IN_STORAGE", location__isnull=False)
                    | models.Q(status="UNLOADED", location__isnull=True)
                ),
                name="pallet_status_location_consistency",
            ),
        ]

    def __str__(self):
        return f"{self.pallet_number} – {self.product_name}"

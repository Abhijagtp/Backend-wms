"""
Operations services – Load & Unload business logic.

All stock mutations are wrapped in transaction.atomic() with
select_for_update() to prevent concurrent conflicts on PostgreSQL.
On SQLite, select_for_update() is a no-op but atomic() still provides
serialisable isolation.
"""

from django.db import transaction, IntegrityError, connection
from django.utils import timezone

from apps.warehouse.models import WarehouseLocation
from apps.inventory.models import Pallet, PalletStatus
from .models import WarehouseOperation, OperationType, OperationStatus


class OperationError(Exception):
    """Raised when a business-rule check fails."""

    def __init__(self, message, code="bad_request", status_code=400):
        super().__init__(message)
        self.message = message
        self.code = code
        self.status_code = status_code


def _supports_select_for_update():
    return connection.vendor != "sqlite"


def load_pallet(
    *,
    pallet_number: str,
    barcode: str,
    product_name: str,
    quantity: int,
    destination_location_code: str,
    user,
) -> dict:
    """
    Load a new pallet into a storage location.

    Business rules enforced:
    1. Destination must exist and be an active storage location (not A1).
    2. Destination must not already be occupied.
    3. pallet_number and barcode must be unique.
    4. quantity must be > 0.
    5. Operation is atomic – concurrent requests cannot occupy the same slot.
    """
    if not product_name or not product_name.strip():
        raise OperationError("Product name is required.")
    if quantity <= 0:
        raise OperationError("Quantity must be greater than zero.")

    # --- Validate destination ---
    try:
        dest = WarehouseLocation.objects.get(code=destination_location_code.upper())
    except WarehouseLocation.DoesNotExist:
        raise OperationError(
            f"Location '{destination_location_code}' does not exist.",
            status_code=404,
        )

    if dest.is_transfer_point:
        raise OperationError("Cannot load pallet to the transfer point (A1).")
    if not dest.is_active:
        raise OperationError(
            f"Location '{dest.code}' is inactive.", status_code=400
        )

    # --- Check uniqueness upfront (fast path) ---
    if Pallet.objects.filter(pallet_number=pallet_number).exists():
        raise OperationError(
            f"Pallet number '{pallet_number}' already exists.", status_code=409
        )
    if Pallet.objects.filter(barcode=barcode).exists():
        raise OperationError(
            f"Barcode '{barcode}' already exists.", status_code=409
        )

    # --- Get A1 for operation record ---
    try:
        a1 = WarehouseLocation.objects.get(code="A1")
    except WarehouseLocation.DoesNotExist:
        raise OperationError(
            "Transfer point A1 is not configured.", status_code=500
        )

    # --- Atomic block ---
    try:
        with transaction.atomic():
            if _supports_select_for_update():
                dest = (
                    WarehouseLocation.objects.select_for_update()
                    .get(pk=dest.pk)
                )

            # Re-check occupancy inside transaction
            if Pallet.objects.filter(
                location=dest, status=PalletStatus.IN_STORAGE
            ).exists():
                raise OperationError(
                    f"Location '{dest.code}' is already occupied.",
                    status_code=409,
                )

            now = timezone.now()
            pallet = Pallet.objects.create(
                pallet_number=pallet_number,
                barcode=barcode,
                product_name=product_name.strip(),
                quantity=quantity,
                location=dest,
                status=PalletStatus.IN_STORAGE,
                created_by=user,
                loaded_at=now,
            )

            WarehouseOperation.objects.create(
                operation_type=OperationType.LOAD,
                pallet=pallet,
                source_location=a1,
                destination_location=dest,
                performed_by=user,
                status=OperationStatus.COMPLETED,
                notes=f"Loaded {pallet_number} to {dest.code}",
            )

    except IntegrityError as e:
        err = str(e).lower()
        if "pallet_number" in err:
            raise OperationError(
                f"Pallet number '{pallet_number}' already exists.",
                status_code=409,
            )
        if "barcode" in err:
            raise OperationError(
                f"Barcode '{barcode}' already exists.", status_code=409
            )
        raise OperationError("A database conflict occurred.", status_code=409)

    return {
        "pallet_number": pallet.pallet_number,
        "location": dest.code,
        "status": pallet.status,
        "quantity": pallet.quantity,
    }


def unload_pallet(*, location_code: str, user) -> dict:
    """
    Unload the pallet at the given storage location.

    The pallet is marked UNLOADED with location=NULL. The record is preserved
    for audit history. Conceptually, the pallet returns to A1 and exits
    warehouse stock immediately.
    """
    code = location_code.upper()

    try:
        loc = WarehouseLocation.objects.get(code=code)
    except WarehouseLocation.DoesNotExist:
        raise OperationError(
            f"Location '{code}' does not exist.", status_code=404
        )

    if loc.is_transfer_point:
        raise OperationError("Cannot unload from the transfer point (A1).")

    # --- Get A1 ---
    try:
        a1 = WarehouseLocation.objects.get(code="A1")
    except WarehouseLocation.DoesNotExist:
        raise OperationError(
            "Transfer point A1 is not configured.", status_code=500
        )

    try:
        with transaction.atomic():
            if _supports_select_for_update():
                loc = (
                    WarehouseLocation.objects.select_for_update()
                    .get(pk=loc.pk)
                )

            pallet = (
                Pallet.objects.filter(
                    location=loc, status=PalletStatus.IN_STORAGE
                )
                .first()
            )
            if not pallet:
                raise OperationError(
                    f"Location '{code}' is empty. Nothing to unload."
                )

            if _supports_select_for_update():
                pallet = (
                    Pallet.objects.select_for_update().get(pk=pallet.pk)
                )

            previous_location = loc.code
            pallet.status = PalletStatus.UNLOADED
            pallet.location = None
            pallet.unloaded_at = timezone.now()
            pallet.save()

            WarehouseOperation.objects.create(
                operation_type=OperationType.UNLOAD,
                pallet=pallet,
                source_location=loc,
                destination_location=a1,
                performed_by=user,
                status=OperationStatus.COMPLETED,
                notes=f"Unloaded {pallet.pallet_number} from {previous_location}",
            )

    except IntegrityError:
        raise OperationError("A database conflict occurred.", status_code=409)

    return {
        "pallet_number": pallet.pallet_number,
        "previous_location": previous_location,
        "status": pallet.status,
        "location": None,
    }

"""
Operations services – Load, Unload, and Transfer business logic.

All stock mutations are wrapped in transaction.atomic() with
select_for_update() to prevent concurrent conflicts on PostgreSQL.
On SQLite, select_for_update() is a no-op, while atomic() + DB constraints
preserve integrity.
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
    Load a new pallet or reload a previously UNLOADED pallet into a storage location.

    Business rules enforced:
    1. Destination must exist and be an active storage location (not A1).
    2. Destination must not already be occupied.
    3. If pallet_number exists and is IN_STORAGE -> reject (409).
    4. If pallet_number exists and is UNLOADED -> reload existing Pallet record,
       enforcing barcode identity match.
    5. If pallet_number is new -> barcode must be unique.
    6. quantity must be > 0 and product_name non-empty.
    """
    pallet_number = pallet_number.strip()
    barcode = barcode.strip()
    product_name = (product_name or "").strip()

    if not pallet_number:
        raise OperationError("Pallet number is required.")
    if not barcode:
        raise OperationError("Barcode is required.")
    if not product_name:
        raise OperationError("Product name is required.")
    if quantity <= 0:
        raise OperationError("Quantity must be greater than zero.")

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

    try:
        a1 = WarehouseLocation.objects.get(code="A1")
    except WarehouseLocation.DoesNotExist:
        raise OperationError(
            "Transfer point A1 is not configured.", status_code=500
        )

    reloaded = False
    try:
        with transaction.atomic():
            if _supports_select_for_update():
                dest = (
                    WarehouseLocation.objects.select_for_update()
                    .get(pk=dest.pk)
                )

            if Pallet.objects.filter(
                location=dest, status=PalletStatus.IN_STORAGE
            ).exists():
                raise OperationError(
                    f"Location '{dest.code}' is already occupied.",
                    status_code=409,
                )

            existing_qs = Pallet.objects.filter(pallet_number=pallet_number)
            if _supports_select_for_update():
                existing_qs = existing_qs.select_for_update()
            existing_pallet = existing_qs.first()

            now = timezone.now()

            if existing_pallet is not None:
                if existing_pallet.status == PalletStatus.IN_STORAGE:
                    loc_code = (
                        existing_pallet.location.code
                        if existing_pallet.location
                        else "unknown"
                    )
                    raise OperationError(
                        f"Pallet '{pallet_number}' is already in storage at {loc_code}.",
                        status_code=409,
                    )
                if existing_pallet.barcode != barcode:
                    raise OperationError(
                        f"Barcode conflict: existing pallet '{pallet_number}' has barcode '{existing_pallet.barcode}'.",
                        status_code=400,
                    )

                existing_pallet.product_name = product_name
                existing_pallet.quantity = quantity
                existing_pallet.location = dest
                existing_pallet.status = PalletStatus.IN_STORAGE
                existing_pallet.loaded_by = user
                existing_pallet.loaded_at = now
                existing_pallet.unloaded_by = None
                existing_pallet.unloaded_at = None
                existing_pallet.save()
                pallet = existing_pallet
                reloaded = True
            else:
                if Pallet.objects.filter(barcode=barcode).exists():
                    raise OperationError(
                        f"Barcode '{barcode}' already exists.", status_code=409
                    )
                pallet = Pallet.objects.create(
                    pallet_number=pallet_number,
                    barcode=barcode,
                    product_name=product_name,
                    quantity=quantity,
                    location=dest,
                    status=PalletStatus.IN_STORAGE,
                    created_by=user,
                    loaded_by=user,
                    loaded_at=now,
                )

            op = WarehouseOperation.objects.create(
                operation_type=OperationType.LOAD,
                pallet=pallet,
                pallet_number=pallet.pallet_number,
                barcode=pallet.barcode,
                product_name=pallet.product_name,
                quantity=pallet.quantity,
                source_location=a1,
                destination_location=dest,
                performed_by=user,
                status=OperationStatus.COMPLETED,
                notes=(
                    f"Reloaded {pallet.pallet_number} to {dest.code}"
                    if reloaded
                    else f"Loaded {pallet.pallet_number} to {dest.code}"
                ),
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
        "operation_id": str(op.id),
        "pallet_number": pallet.pallet_number,
        "location": dest.code,
        "status": pallet.status,
        "quantity": pallet.quantity,
        "reloaded": reloaded,
        "result": op.status,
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

            pallet_qs = Pallet.objects.filter(
                location=loc, status=PalletStatus.IN_STORAGE
            )
            if _supports_select_for_update():
                pallet_qs = pallet_qs.select_for_update()
            pallet = pallet_qs.first()

            if not pallet:
                raise OperationError(
                    f"Location '{code}' is empty. Nothing to unload."
                )

            previous_location = loc.code
            pallet.status = PalletStatus.UNLOADED
            pallet.location = None
            pallet.unloaded_by = user
            pallet.unloaded_at = timezone.now()
            pallet.save()

            op = WarehouseOperation.objects.create(
                operation_type=OperationType.UNLOAD,
                pallet=pallet,
                pallet_number=pallet.pallet_number,
                barcode=pallet.barcode,
                product_name=pallet.product_name,
                quantity=pallet.quantity,
                source_location=loc,
                destination_location=a1,
                performed_by=user,
                status=OperationStatus.COMPLETED,
                notes=f"Unloaded {pallet.pallet_number} from {previous_location}",
            )

    except IntegrityError:
        raise OperationError("A database conflict occurred.", status_code=409)

    return {
        "operation_id": str(op.id),
        "pallet_number": pallet.pallet_number,
        "previous_location": previous_location,
        "status": pallet.status,
        "location": None,
        "result": op.status,
    }


def transfer_pallet(
    *,
    pallet_number: str,
    source_location_code: str,
    destination_location_code: str,
    user,
) -> dict:
    """
    Atomically transfer an IN_STORAGE pallet directly from source_location
    to destination_location.
    """
    pallet_number = pallet_number.strip()
    src_code = source_location_code.strip().upper()
    dst_code = destination_location_code.strip().upper()

    if src_code == dst_code:
        raise OperationError(
            "Source and destination locations must be different."
        )

    try:
        src = WarehouseLocation.objects.get(code=src_code)
    except WarehouseLocation.DoesNotExist:
        raise OperationError(
            f"Source location '{src_code}' does not exist.", status_code=404
        )

    try:
        dst = WarehouseLocation.objects.get(code=dst_code)
    except WarehouseLocation.DoesNotExist:
        raise OperationError(
            f"Destination location '{dst_code}' does not exist.", status_code=404
        )

    if src.is_transfer_point:
        raise OperationError("Cannot transfer from transfer point (A1).")
    if dst.is_transfer_point:
        raise OperationError("Cannot transfer to transfer point (A1).")
    if not dst.is_active:
        raise OperationError(f"Destination location '{dst.code}' is inactive.")

    try:
        with transaction.atomic():
            # Lock locations in deterministic PK order to prevent deadlocks
            if _supports_select_for_update():
                ordered_ids = sorted([src.pk, dst.pk])
                locked = {
                    loc.pk: loc
                    for loc in WarehouseLocation.objects.select_for_update().filter(
                        pk__in=ordered_ids
                    )
                }
                src = locked[src.pk]
                dst = locked[dst.pk]

            pallet_qs = Pallet.objects.filter(pallet_number=pallet_number)
            if _supports_select_for_update():
                pallet_qs = pallet_qs.select_for_update()
            pallet = pallet_qs.first()

            if not pallet:
                raise OperationError(
                    f"Pallet '{pallet_number}' does not exist.", status_code=404
                )

            if pallet.status != PalletStatus.IN_STORAGE:
                raise OperationError(
                    f"Pallet '{pallet_number}' is not in storage (status: {pallet.status})."
                )

            if pallet.location_id != src.pk:
                actual = pallet.location.code if pallet.location else "none"
                raise OperationError(
                    f"Pallet '{pallet_number}' is at '{actual}', not '{src.code}'."
                )

            if Pallet.objects.filter(
                location=dst, status=PalletStatus.IN_STORAGE
            ).exists():
                raise OperationError(
                    f"Destination location '{dst.code}' is already occupied.",
                    status_code=409,
                )

            pallet.location = dst
            pallet.save()

            op = WarehouseOperation.objects.create(
                operation_type=OperationType.TRANSFER,
                pallet=pallet,
                pallet_number=pallet.pallet_number,
                barcode=pallet.barcode,
                product_name=pallet.product_name,
                quantity=pallet.quantity,
                source_location=src,
                destination_location=dst,
                performed_by=user,
                status=OperationStatus.COMPLETED,
                notes=f"Transferred {pallet.pallet_number} from {src.code} to {dst.code}",
            )

    except IntegrityError:
        raise OperationError("A database conflict occurred.", status_code=409)

    return {
        "operation_id": str(op.id),
        "pallet_number": pallet.pallet_number,
        "source_location": src.code,
        "destination_location": dst.code,
        "status": pallet.status,
        "result": op.status,
    }

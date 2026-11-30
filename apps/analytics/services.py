"""
Analytics services.
"""

from django.db.models import Sum, Count
from django.utils import timezone

from apps.inventory.models import Pallet, PalletStatus
from apps.warehouse.models import WarehouseLocation
from apps.shuttle.models import Shuttle
from .models import OccupancySnapshot


def get_overview():
    """Build the analytics overview payload."""
    storage_capacity = WarehouseLocation.objects.filter(
        is_transfer_point=False
    ).count()
    occupied = Pallet.objects.filter(status=PalletStatus.IN_STORAGE).count()
    free = storage_capacity - occupied
    occupancy_pct = round((occupied / storage_capacity) * 100, 2) if storage_capacity else 0

    total_active = occupied  # one pallet per location
    total_qty = (
        Pallet.objects.filter(status=PalletStatus.IN_STORAGE)
        .aggregate(total=Sum("quantity"))["total"]
        or 0
    )

    shuttle = Shuttle.objects.first()
    shuttle_status = shuttle.status if shuttle else "NOT_CONFIGURED"

    return {
        "total_capacity": storage_capacity,
        "occupied": occupied,
        "free": free,
        "occupancy_percentage": occupancy_pct,
        "total_active_pallets": total_active,
        "total_quantity": total_qty,
        "shuttle_status": shuttle_status,
    }


def get_occupancy_history(days=7):
    """
    Return occupancy snapshots for the last *days* calendar days.

    For past days, returns stored OccupancySnapshot records.
    For the current day, returns live warehouse state.
    """
    today = timezone.now().date()

    snapshots = list(
        OccupancySnapshot.objects.filter(
            snapshot_date__gte=today - timezone.timedelta(days=days)
        )
        .order_by("snapshot_date")
        .values("snapshot_date", "occupied_count", "free_count", "total_capacity")
    )

    snapshot_dates = {s["snapshot_date"] for s in snapshots}
    if today not in snapshot_dates:
        storage_capacity = WarehouseLocation.objects.filter(
            is_transfer_point=False
        ).count()
        occupied = Pallet.objects.filter(status=PalletStatus.IN_STORAGE).count()
        snapshots.append(
            {
                "snapshot_date": today,
                "occupied_count": occupied,
                "free_count": storage_capacity - occupied,
                "total_capacity": storage_capacity,
            }
        )

    snapshots.sort(key=lambda s: s["snapshot_date"])
    return snapshots[-days:]


def get_inventory_summary():
    """Aggregate inventory statistics."""
    in_storage = Pallet.objects.filter(status=PalletStatus.IN_STORAGE)
    unloaded = Pallet.objects.filter(status=PalletStatus.UNLOADED)

    products = (
        in_storage.values("product_name")
        .annotate(
            count=Count("id"),
            total_quantity=Sum("quantity"),
        )
        .order_by("product_name")
    )

    return {
        "total_pallets_in_storage": in_storage.count(),
        "total_pallets_unloaded": unloaded.count(),
        "total_quantity_in_storage": in_storage.aggregate(
            total=Sum("quantity")
        )["total"]
        or 0,
        "products": list(products),
    }

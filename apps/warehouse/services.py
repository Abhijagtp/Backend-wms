"""
Warehouse services.
"""

from .models import WarehouseLocation
from apps.inventory.models import Pallet


def get_warehouse_summary():
    """Return summary statistics for the warehouse map."""
    locations = WarehouseLocation.objects.all()
    total = locations.count()
    storage_capacity = locations.filter(is_transfer_point=False).count()
    occupied = Pallet.objects.filter(status="IN_STORAGE").count()
    free = storage_capacity - occupied
    return {
        "total_locations": total,
        "storage_capacity": storage_capacity,
        "occupied": occupied,
        "free": free,
    }

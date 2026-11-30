"""
Inventory services.
"""

from .models import Pallet


def get_active_inventory():
    """Return queryset of pallets currently in storage."""
    return Pallet.objects.filter(status="IN_STORAGE").select_related(
        "location", "created_by"
    )


def get_all_pallets():
    """Return all pallets (including unloaded history)."""
    return Pallet.objects.all().select_related("location", "created_by")

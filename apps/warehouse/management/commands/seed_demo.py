"""
Idempotent management command to seed demo data.

Usage:
    python manage.py seed_demo

Requires the following environment variables:
    EVAL_ADMIN_USERNAME, EVAL_ADMIN_PASSWORD
    EVAL_AUDITOR_USERNAME, EVAL_AUDITOR_PASSWORD
    EVAL_TECHNICIAN_USERNAME, EVAL_TECHNICIAN_PASSWORD

Creates:
    1. 25 warehouse locations (A1–E5), A1 as transfer point.
    2. SHUTTLE-001.
    3. Sample pallets in storage.
    4. 7-day occupancy history (end-of-day snapshots).
    5. 3 demo accounts (admin, auditor, technician).

Idempotent: running multiple times never creates duplicates or deletes
non-demo data.
"""

import os
from datetime import timedelta

from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone

from apps.accounts.models import CustomUser, UserRole
from apps.warehouse.models import WarehouseLocation
from apps.inventory.models import Pallet, PalletStatus
from apps.shuttle.models import Shuttle
from apps.analytics.models import OccupancySnapshot


COLUMN_LABELS = ["A", "B", "C", "D", "E"]
ROW_NUMBERS = [1, 2, 3, 4, 5]

# Sample pallets to seed (placed deterministically)
SAMPLE_PALLETS = [
    {
        "pallet_number": "PLT-DEMO-001",
        "barcode": "BC-DEMO-001",
        "product_name": "Laptop",
        "quantity": 50,
        "location_code": "B2",
    },
    {
        "pallet_number": "PLT-DEMO-002",
        "barcode": "BC-DEMO-002",
        "product_name": "Monitor",
        "quantity": 30,
        "location_code": "C3",
    },
    {
        "pallet_number": "PLT-DEMO-003",
        "barcode": "BC-DEMO-003",
        "product_name": "Keyboard",
        "quantity": 100,
        "location_code": "D4",
    },
]


class Command(BaseCommand):
    help = "Seed demo data for the WMS (idempotent)."

    def handle(self, *args, **options):
        self._validate_env()
        self._seed_locations()
        self._seed_shuttle()
        admin_user = self._seed_users()
        self._seed_pallets(admin_user)
        self._seed_occupancy_history()
        self.stdout.write(self.style.SUCCESS("✓ Demo data seeded successfully."))

    # ── helpers ──────────────────────────────────────────────────────────

    def _validate_env(self):
        required = [
            "EVAL_ADMIN_USERNAME",
            "EVAL_ADMIN_PASSWORD",
            "EVAL_AUDITOR_USERNAME",
            "EVAL_AUDITOR_PASSWORD",
            "EVAL_TECHNICIAN_USERNAME",
            "EVAL_TECHNICIAN_PASSWORD",
        ]
        missing = [v for v in required if not os.environ.get(v)]
        if missing:
            raise CommandError(
                f"Missing required environment variables: {', '.join(missing)}. "
                "Set them before running seed_demo."
            )

    def _seed_locations(self):
        created = 0
        for row in ROW_NUMBERS:
            for col in COLUMN_LABELS:
                code = f"{col}{row}"
                _, was_created = WarehouseLocation.objects.get_or_create(
                    code=code,
                    defaults={
                        "row_number": row,
                        "column_label": col,
                        "is_transfer_point": code == "A1",
                        "is_active": True,
                    },
                )
                if was_created:
                    created += 1
        self.stdout.write(f"  Locations: {created} created, {25 - created} already existed.")

    def _seed_shuttle(self):
        _, created = Shuttle.objects.get_or_create(
            identifier="SHUTTLE-001",
            defaults={"status": "IDLE", "battery_percentage": 85},
        )
        self.stdout.write(
            f"  Shuttle: {'created' if created else 'already exists'}."
        )

    def _seed_users(self):
        accounts = [
            (
                os.environ["EVAL_ADMIN_USERNAME"],
                os.environ["EVAL_ADMIN_PASSWORD"],
                UserRole.ADMIN,
            ),
            (
                os.environ["EVAL_AUDITOR_USERNAME"],
                os.environ["EVAL_AUDITOR_PASSWORD"],
                UserRole.AUDITOR,
            ),
            (
                os.environ["EVAL_TECHNICIAN_USERNAME"],
                os.environ["EVAL_TECHNICIAN_PASSWORD"],
                UserRole.TECHNICIAN,
            ),
        ]
        admin_user = None
        for username, password, role in accounts:
            user, created = CustomUser.objects.get_or_create(
                username=username,
                defaults={
                    "role": role,
                    "is_active": True,
                    "is_staff": role == UserRole.ADMIN,
                    "email": f"{username}@wms.local",
                },
            )
            if created:
                user.set_password(password)
                user.save()
                self.stdout.write(f"  User '{username}' ({role}) created.")
            else:
                self.stdout.write(f"  User '{username}' already exists.")
            if role == UserRole.ADMIN:
                admin_user = user
        return admin_user

    def _seed_pallets(self, admin_user):
        for p in SAMPLE_PALLETS:
            if Pallet.objects.filter(pallet_number=p["pallet_number"]).exists():
                self.stdout.write(f"  Pallet {p['pallet_number']} already exists.")
                continue
            loc = WarehouseLocation.objects.get(code=p["location_code"])
            # Skip if location already occupied
            if Pallet.objects.filter(location=loc, status=PalletStatus.IN_STORAGE).exists():
                self.stdout.write(
                    f"  Location {p['location_code']} already occupied, skipping {p['pallet_number']}."
                )
                continue
            Pallet.objects.create(
                pallet_number=p["pallet_number"],
                barcode=p["barcode"],
                product_name=p["product_name"],
                quantity=p["quantity"],
                location=loc,
                status=PalletStatus.IN_STORAGE,
                created_by=admin_user,
                loaded_at=timezone.now(),
            )
            self.stdout.write(f"  Pallet {p['pallet_number']} loaded at {p['location_code']}.")

    def _seed_occupancy_history(self):
        """
        Seed 7 days of occupancy history with reproducible values.

        Values represent end-of-day snapshots. The pattern starts at 1
        occupied location and ramps up to match the current demo state
        (3 occupied) on the most recent past day.
        """
        today = timezone.now().date()
        # Reproducible pattern: 7 days ending yesterday
        # occupied counts ramp: 1,1,2,2,2,3,3
        occupied_values = [1, 1, 2, 2, 2, 3, 3]
        created = 0
        for i, occ in enumerate(occupied_values):
            day = today - timedelta(days=7 - i)
            _, was_created = OccupancySnapshot.objects.get_or_create(
                snapshot_date=day,
                defaults={
                    "occupied_count": occ,
                    "free_count": 24 - occ,
                    "total_capacity": 24,
                },
            )
            if was_created:
                created += 1
        self.stdout.write(
            f"  Occupancy history: {created} snapshots created, "
            f"{7 - created} already existed."
        )

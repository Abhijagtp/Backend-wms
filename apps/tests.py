"""
Comprehensive API test suite for the IITB WMS.

Covers:
- Authentication (login, refresh, logout, me)
- Role permissions (admin, auditor, technician)
- Warehouse map and locations (25 locations, A1 transfer point)
- Load operations (success, duplicate pallet, occupied, A1, invalid qty)
- Unload operations (success, empty location, invalid, auditor denied)
- Analytics (overview, occupancy history, inventory summary)
- Seeding idempotency
"""

import os
from django.test import TestCase, override_settings
from rest_framework.test import APIClient
from rest_framework import status

from apps.accounts.models import CustomUser, UserRole
from apps.warehouse.models import WarehouseLocation
from apps.inventory.models import Pallet, PalletStatus
from apps.shuttle.models import Shuttle
from apps.analytics.models import OccupancySnapshot


def _setup_locations():
    """Create all 25 warehouse locations."""
    cols = ["A", "B", "C", "D", "E"]
    rows = [1, 2, 3, 4, 5]
    for r in rows:
        for c in cols:
            code = f"{c}{r}"
            WarehouseLocation.objects.get_or_create(
                code=code,
                defaults={
                    "row_number": r,
                    "column_label": c,
                    "is_transfer_point": code == "A1",
                    "is_active": True,
                },
            )


def _create_user(username, password, role):
    user = CustomUser.objects.create_user(
        username=username,
        password=password,
        role=role,
        email=f"{username}@test.local",
    )
    return user


def _login(client, username, password):
    resp = client.post(
        "/api/v1/auth/login/",
        {"username": username, "password": password},
        format="json",
    )
    if resp.status_code == 200 and resp.json().get("data"):
        token = resp.json()["data"]["access"]
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        return resp.json()["data"]
    return None


class AuthenticationTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = _create_user("testadmin", "StrongPass123!", UserRole.ADMIN)

    def test_valid_login(self):
        resp = self.client.post(
            "/api/v1/auth/login/",
            {"username": "testadmin", "password": "StrongPass123!"},
            format="json",
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertTrue(data["success"])
        self.assertIn("access", data["data"])
        self.assertIn("refresh", data["data"])

    def test_invalid_login(self):
        resp = self.client.post(
            "/api/v1/auth/login/",
            {"username": "testadmin", "password": "wrong"},
            format="json",
        )
        self.assertIn(resp.status_code, [400, 401])
        self.assertFalse(resp.json()["success"])

    def test_token_refresh(self):
        login_resp = self.client.post(
            "/api/v1/auth/login/",
            {"username": "testadmin", "password": "StrongPass123!"},
            format="json",
        )
        refresh = login_resp.json()["data"]["refresh"]
        resp = self.client.post(
            "/api/v1/auth/token/refresh/",
            {"refresh": refresh},
            format="json",
        )
        self.assertEqual(resp.status_code, 200)
        self.assertIn("access", resp.json()["data"])

    def test_unauthenticated_access(self):
        resp = self.client.get("/api/v1/warehouse/map/")
        self.assertEqual(resp.status_code, 401)

    def test_me_endpoint(self):
        _login(self.client, "testadmin", "StrongPass123!")
        resp = self.client.get("/api/v1/auth/me/")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.json()["data"]["username"], "testadmin")

    def test_logout(self):
        login_resp = self.client.post(
            "/api/v1/auth/login/",
            {"username": "testadmin", "password": "StrongPass123!"},
            format="json",
        )
        refresh = login_resp.json()["data"]["refresh"]
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {login_resp.json()['data']['access']}"
        )
        resp = self.client.post(
            "/api/v1/auth/logout/",
            {"refresh": refresh},
            format="json",
        )
        self.assertEqual(resp.status_code, 200)


class RolePermissionTests(TestCase):
    def setUp(self):
        self.admin_client = APIClient()
        self.auditor_client = APIClient()
        self.tech_client = APIClient()
        _setup_locations()
        Shuttle.objects.get_or_create(
            identifier="SHUTTLE-001",
            defaults={"status": "IDLE", "battery_percentage": 85},
        )
        self.admin = _create_user("admin1", "Pass1234!", UserRole.ADMIN)
        self.auditor = _create_user("auditor1", "Pass1234!", UserRole.AUDITOR)
        self.tech = _create_user("tech1", "Pass1234!", UserRole.TECHNICIAN)
        _login(self.admin_client, "admin1", "Pass1234!")
        _login(self.auditor_client, "auditor1", "Pass1234!")
        _login(self.tech_client, "tech1", "Pass1234!")

    def test_admin_can_create_user(self):
        resp = self.admin_client.post(
            "/api/v1/users/",
            {
                "username": "newuser",
                "password": "NewPass123!",
                "role": "technician",
                "email": "new@test.local",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 201)

    def test_technician_cannot_create_user(self):
        resp = self.tech_client.post(
            "/api/v1/users/",
            {
                "username": "newuser2",
                "password": "NewPass123!",
                "role": "technician",
                "email": "new2@test.local",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 403)

    def test_auditor_cannot_load(self):
        resp = self.auditor_client.post(
            "/api/v1/operations/load/",
            {
                "pallet_number": "PLT-X001",
                "barcode": "BC-X001",
                "product_name": "Widget",
                "quantity": 10,
                "destination_location": "B1",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 403)

    def test_auditor_cannot_unload(self):
        resp = self.auditor_client.post(
            "/api/v1/operations/unload/",
            {"location": "B1"},
            format="json",
        )
        self.assertEqual(resp.status_code, 403)

    def test_technician_cannot_access_analytics(self):
        resp = self.tech_client.get("/api/v1/analytics/overview/")
        self.assertEqual(resp.status_code, 403)

    def test_auditor_can_view_analytics(self):
        resp = self.auditor_client.get("/api/v1/analytics/overview/")
        self.assertEqual(resp.status_code, 200)

    def test_admin_can_view_analytics(self):
        resp = self.admin_client.get("/api/v1/analytics/overview/")
        self.assertEqual(resp.status_code, 200)

    def test_all_roles_can_view_warehouse_map(self):
        for c in [self.admin_client, self.auditor_client, self.tech_client]:
            resp = c.get("/api/v1/warehouse/map/")
            self.assertEqual(resp.status_code, 200)

    def test_all_roles_can_view_shuttle(self):
        for c in [self.admin_client, self.auditor_client, self.tech_client]:
            resp = c.get("/api/v1/shuttle/status/")
            self.assertEqual(resp.status_code, 200)


class WarehouseTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        _setup_locations()
        self.user = _create_user("wh_admin", "Pass1234!", UserRole.ADMIN)
        _login(self.client, "wh_admin", "Pass1234!")

    def test_exactly_25_locations(self):
        self.assertEqual(WarehouseLocation.objects.count(), 25)

    def test_a1_is_transfer_point(self):
        a1 = WarehouseLocation.objects.get(code="A1")
        self.assertTrue(a1.is_transfer_point)

    def test_24_storage_locations(self):
        storage = WarehouseLocation.objects.filter(is_transfer_point=False)
        self.assertEqual(storage.count(), 24)

    def test_map_returns_all_locations(self):
        resp = self.client.get("/api/v1/warehouse/map/")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()["data"]
        self.assertEqual(len(data["locations"]), 25)
        self.assertEqual(data["total_locations"], 25)
        self.assertEqual(data["storage_capacity"], 24)

    def test_correct_occupied_free_counts(self):
        loc = WarehouseLocation.objects.get(code="B1")
        Pallet.objects.create(
            pallet_number="PLT-WH01",
            barcode="BC-WH01",
            product_name="Test",
            quantity=5,
            location=loc,
            status=PalletStatus.IN_STORAGE,
            created_by=self.user,
        )
        resp = self.client.get("/api/v1/warehouse/map/")
        data = resp.json()["data"]
        self.assertEqual(data["occupied"], 1)
        self.assertEqual(data["free"], 23)


class LoadTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        _setup_locations()
        Shuttle.objects.get_or_create(
            identifier="SHUTTLE-001",
            defaults={"status": "IDLE", "battery_percentage": 85},
        )
        self.admin = _create_user("load_admin", "Pass1234!", UserRole.ADMIN)
        self.tech = _create_user("load_tech", "Pass1234!", UserRole.TECHNICIAN)
        _login(self.client, "load_admin", "Pass1234!")

    def test_successful_load(self):
        resp = self.client.post(
            "/api/v1/operations/load/",
            {
                "pallet_number": "PLT-L001",
                "barcode": "BC-L001",
                "product_name": "Widget",
                "quantity": 10,
                "destination_location": "B1",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 201)
        self.assertTrue(resp.json()["success"])
        self.assertEqual(resp.json()["data"]["location"], "B1")
        self.assertEqual(resp.json()["data"]["status"], "IN_STORAGE")
        # Verify pallet exists in DB
        self.assertTrue(Pallet.objects.filter(pallet_number="PLT-L001").exists())

    def test_duplicate_pallet_number(self):
        self.client.post(
            "/api/v1/operations/load/",
            {
                "pallet_number": "PLT-DUP",
                "barcode": "BC-DUP1",
                "product_name": "A",
                "quantity": 1,
                "destination_location": "B1",
            },
            format="json",
        )
        resp = self.client.post(
            "/api/v1/operations/load/",
            {
                "pallet_number": "PLT-DUP",
                "barcode": "BC-DUP2",
                "product_name": "B",
                "quantity": 1,
                "destination_location": "B2",
            },
            format="json",
        )
        self.assertIn(resp.status_code, [400, 409])

    def test_duplicate_barcode(self):
        self.client.post(
            "/api/v1/operations/load/",
            {
                "pallet_number": "PLT-BC1",
                "barcode": "BC-SAME",
                "product_name": "A",
                "quantity": 1,
                "destination_location": "B1",
            },
            format="json",
        )
        resp = self.client.post(
            "/api/v1/operations/load/",
            {
                "pallet_number": "PLT-BC2",
                "barcode": "BC-SAME",
                "product_name": "B",
                "quantity": 1,
                "destination_location": "B2",
            },
            format="json",
        )
        self.assertIn(resp.status_code, [400, 409])

    def test_occupied_destination(self):
        self.client.post(
            "/api/v1/operations/load/",
            {
                "pallet_number": "PLT-OCC1",
                "barcode": "BC-OCC1",
                "product_name": "A",
                "quantity": 1,
                "destination_location": "C1",
            },
            format="json",
        )
        resp = self.client.post(
            "/api/v1/operations/load/",
            {
                "pallet_number": "PLT-OCC2",
                "barcode": "BC-OCC2",
                "product_name": "B",
                "quantity": 1,
                "destination_location": "C1",
            },
            format="json",
        )
        self.assertIn(resp.status_code, [400, 409])

    def test_a1_as_destination(self):
        resp = self.client.post(
            "/api/v1/operations/load/",
            {
                "pallet_number": "PLT-A1",
                "barcode": "BC-A1",
                "product_name": "X",
                "quantity": 1,
                "destination_location": "A1",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 400)

    def test_invalid_quantity_zero(self):
        resp = self.client.post(
            "/api/v1/operations/load/",
            {
                "pallet_number": "PLT-Q0",
                "barcode": "BC-Q0",
                "product_name": "X",
                "quantity": 0,
                "destination_location": "B1",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 400)

    def test_invalid_quantity_negative(self):
        resp = self.client.post(
            "/api/v1/operations/load/",
            {
                "pallet_number": "PLT-QN",
                "barcode": "BC-QN",
                "product_name": "X",
                "quantity": -5,
                "destination_location": "B1",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 400)

    def test_unauthorized_auditor(self):
        auditor_client = APIClient()
        _create_user("load_auditor", "Pass1234!", UserRole.AUDITOR)
        _login(auditor_client, "load_auditor", "Pass1234!")
        resp = auditor_client.post(
            "/api/v1/operations/load/",
            {
                "pallet_number": "PLT-AU",
                "barcode": "BC-AU",
                "product_name": "X",
                "quantity": 1,
                "destination_location": "B1",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 403)

    def test_technician_can_load(self):
        tech_client = APIClient()
        _login(tech_client, "load_tech", "Pass1234!")
        resp = tech_client.post(
            "/api/v1/operations/load/",
            {
                "pallet_number": "PLT-TC",
                "barcode": "BC-TC",
                "product_name": "TechWidget",
                "quantity": 5,
                "destination_location": "D1",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 201)

    def test_invalid_location(self):
        resp = self.client.post(
            "/api/v1/operations/load/",
            {
                "pallet_number": "PLT-INV",
                "barcode": "BC-INV",
                "product_name": "X",
                "quantity": 1,
                "destination_location": "Z9",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 404)


class UnloadTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        _setup_locations()
        Shuttle.objects.get_or_create(
            identifier="SHUTTLE-001",
            defaults={"status": "IDLE", "battery_percentage": 85},
        )
        self.admin = _create_user("unl_admin", "Pass1234!", UserRole.ADMIN)
        _login(self.client, "unl_admin", "Pass1234!")
        # Load a pallet
        self.client.post(
            "/api/v1/operations/load/",
            {
                "pallet_number": "PLT-UNL",
                "barcode": "BC-UNL",
                "product_name": "Unloadable",
                "quantity": 10,
                "destination_location": "B2",
            },
            format="json",
        )

    def test_successful_unload(self):
        resp = self.client.post(
            "/api/v1/operations/unload/",
            {"location": "B2"},
            format="json",
        )
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(resp.json()["success"])
        data = resp.json()["data"]
        self.assertEqual(data["status"], "UNLOADED")
        self.assertIsNone(data["location"])
        self.assertEqual(data["previous_location"], "B2")

    def test_pallet_history_preserved(self):
        self.client.post(
            "/api/v1/operations/unload/",
            {"location": "B2"},
            format="json",
        )
        pallet = Pallet.objects.get(pallet_number="PLT-UNL")
        self.assertEqual(pallet.status, PalletStatus.UNLOADED)
        self.assertIsNone(pallet.location)
        self.assertIsNotNone(pallet.unloaded_at)

    def test_location_becomes_free(self):
        self.client.post(
            "/api/v1/operations/unload/",
            {"location": "B2"},
            format="json",
        )
        resp = self.client.get("/api/v1/warehouse/map/")
        data = resp.json()["data"]
        self.assertEqual(data["occupied"], 0)
        self.assertEqual(data["free"], 24)

    def test_unload_empty_location(self):
        resp = self.client.post(
            "/api/v1/operations/unload/",
            {"location": "E5"},
            format="json",
        )
        self.assertEqual(resp.status_code, 400)

    def test_unload_invalid_location(self):
        resp = self.client.post(
            "/api/v1/operations/unload/",
            {"location": "Z9"},
            format="json",
        )
        self.assertEqual(resp.status_code, 404)

    def test_unload_a1(self):
        resp = self.client.post(
            "/api/v1/operations/unload/",
            {"location": "A1"},
            format="json",
        )
        self.assertEqual(resp.status_code, 400)

    def test_auditor_cannot_unload(self):
        auditor_client = APIClient()
        _create_user("unl_auditor", "Pass1234!", UserRole.AUDITOR)
        _login(auditor_client, "unl_auditor", "Pass1234!")
        resp = auditor_client.post(
            "/api/v1/operations/unload/",
            {"location": "B2"},
            format="json",
        )
        self.assertEqual(resp.status_code, 403)


class AnalyticsTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        _setup_locations()
        Shuttle.objects.get_or_create(
            identifier="SHUTTLE-001",
            defaults={"status": "IDLE", "battery_percentage": 85},
        )
        self.admin = _create_user("an_admin", "Pass1234!", UserRole.ADMIN)
        _login(self.client, "an_admin", "Pass1234!")
        # Load 2 pallets
        for i in range(1, 3):
            self.client.post(
                "/api/v1/operations/load/",
                {
                    "pallet_number": f"PLT-AN{i}",
                    "barcode": f"BC-AN{i}",
                    "product_name": f"Product{i}",
                    "quantity": i * 10,
                    "destination_location": f"B{i}",
                },
                format="json",
            )

    def test_overview_correct(self):
        resp = self.client.get("/api/v1/analytics/overview/")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()["data"]
        self.assertEqual(data["total_capacity"], 24)
        self.assertEqual(data["occupied"], 2)
        self.assertEqual(data["free"], 22)
        self.assertEqual(data["total_active_pallets"], 2)
        self.assertEqual(data["total_quantity"], 30)

    def test_occupancy_history(self):
        from datetime import timedelta
        from django.utils import timezone

        today = timezone.now().date()
        for i in range(7):
            d = today - timedelta(days=7 - i)
            OccupancySnapshot.objects.get_or_create(
                snapshot_date=d,
                defaults={
                    "occupied_count": i,
                    "free_count": 24 - i,
                    "total_capacity": 24,
                },
            )

        resp = self.client.get("/api/v1/analytics/occupancy-history/")
        self.assertEqual(resp.status_code, 200)
        snapshots = resp.json()["data"]
        self.assertGreaterEqual(len(snapshots), 7)
        for s in snapshots:
            self.assertEqual(
                s["occupied_count"] + s["free_count"], 24,
                f"Snapshot {s['snapshot_date']}: occupied + free != 24",
            )

    def test_inventory_summary(self):
        resp = self.client.get("/api/v1/analytics/inventory-summary/")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()["data"]
        self.assertEqual(data["total_pallets_in_storage"], 2)
        self.assertEqual(data["total_quantity_in_storage"], 30)


class SeedTests(TestCase):
    """Test the seed_demo management command."""

    def test_idempotent_seed(self):
        from django.core.management import call_command

        env_vars = {
            "EVAL_ADMIN_USERNAME": "seed_admin",
            "EVAL_ADMIN_PASSWORD": "SeedPass1!",
            "EVAL_AUDITOR_USERNAME": "seed_auditor",
            "EVAL_AUDITOR_PASSWORD": "SeedPass2!",
            "EVAL_TECHNICIAN_USERNAME": "seed_tech",
            "EVAL_TECHNICIAN_PASSWORD": "SeedPass3!",
        }
        for k, v in env_vars.items():
            os.environ[k] = v

        call_command("seed_demo", verbosity=0)
        loc_count_1 = WarehouseLocation.objects.count()
        user_count_1 = CustomUser.objects.count()
        shuttle_count_1 = Shuttle.objects.count()

        # Run again
        call_command("seed_demo", verbosity=0)
        self.assertEqual(WarehouseLocation.objects.count(), loc_count_1)
        self.assertEqual(CustomUser.objects.count(), user_count_1)
        self.assertEqual(Shuttle.objects.count(), shuttle_count_1)

    def test_correct_demo_roles(self):
        from django.core.management import call_command

        env_vars = {
            "EVAL_ADMIN_USERNAME": "role_admin",
            "EVAL_ADMIN_PASSWORD": "RolePass1!",
            "EVAL_AUDITOR_USERNAME": "role_auditor",
            "EVAL_AUDITOR_PASSWORD": "RolePass2!",
            "EVAL_TECHNICIAN_USERNAME": "role_tech",
            "EVAL_TECHNICIAN_PASSWORD": "RolePass3!",
        }
        for k, v in env_vars.items():
            os.environ[k] = v

        call_command("seed_demo", verbosity=0)
        self.assertEqual(
            CustomUser.objects.get(username="role_admin").role, UserRole.ADMIN
        )
        self.assertEqual(
            CustomUser.objects.get(username="role_auditor").role, UserRole.AUDITOR
        )
        self.assertEqual(
            CustomUser.objects.get(username="role_tech").role, UserRole.TECHNICIAN
        )

    def test_no_hardcoded_passwords(self):
        """seed_demo fails when env vars are missing."""
        from django.core.management import call_command, CommandError as CmdErr

        for key in [
            "EVAL_ADMIN_USERNAME",
            "EVAL_ADMIN_PASSWORD",
            "EVAL_AUDITOR_USERNAME",
            "EVAL_AUDITOR_PASSWORD",
            "EVAL_TECHNICIAN_USERNAME",
            "EVAL_TECHNICIAN_PASSWORD",
        ]:
            os.environ.pop(key, None)

        with self.assertRaises(CmdErr):
            call_command("seed_demo", verbosity=0)


class HealthCheckTests(TestCase):
    def test_health_endpoint(self):
        resp = self.client.get("/health/")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["status"], "ok")
        self.assertEqual(data["database"], "connected")


class PalletLifecycleAndReloadTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        _setup_locations()
        Shuttle.objects.get_or_create(
            identifier="SHUTTLE-001",
            defaults={"status": "IDLE", "battery_percentage": 85},
        )
        self.admin = _create_user("life_admin", "Pass1234!", UserRole.ADMIN)
        self.tech = _create_user("life_tech", "Pass1234!", UserRole.TECHNICIAN)
        _login(self.client, "life_admin", "Pass1234!")

    def test_load_unload_reload_reuses_same_pallet_record(self):
        # 1. Initial load into B2
        r1 = self.client.post(
            "/api/v1/operations/load/",
            {
                "pallet_number": "PAL-LIFE-1",
                "barcode": "BC-LIFE-1",
                "product_name": "Laptop",
                "quantity": 10,
                "destination_location": "B2",
            },
            format="json",
        )
        self.assertEqual(r1.status_code, 201)
        self.assertFalse(r1.json()["data"]["reloaded"])

        # 2. Loading an already IN_STORAGE pallet is rejected
        r_dup = self.client.post(
            "/api/v1/operations/load/",
            {
                "pallet_number": "PAL-LIFE-1",
                "barcode": "BC-LIFE-1",
                "product_name": "Laptop",
                "quantity": 10,
                "destination_location": "C2",
            },
            format="json",
        )
        self.assertEqual(r_dup.status_code, 409)

        # 3. Unload from B2
        r_unl = self.client.post(
            "/api/v1/operations/unload/",
            {"location": "B2"},
            format="json",
        )
        self.assertEqual(r_unl.status_code, 200)
        self.assertIn("operation_id", r_unl.json()["data"])
        pallet = Pallet.objects.get(pallet_number="PAL-LIFE-1")
        self.assertEqual(pallet.status, PalletStatus.UNLOADED)
        self.assertIsNone(pallet.location)
        self.assertEqual(pallet.unloaded_by, self.admin)
        original_id = pallet.id

        # 4. Reload with conflicting barcode is rejected
        r_bad_bc = self.client.post(
            "/api/v1/operations/load/",
            {
                "pallet_number": "PAL-LIFE-1",
                "barcode": "BC-DIFFERENT",
                "product_name": "Monitor",
                "quantity": 20,
                "destination_location": "D4",
            },
            format="json",
        )
        self.assertEqual(r_bad_bc.status_code, 400)

        # 5. Reload with matching barcode into D4 as technician
        tech_client = APIClient()
        _login(tech_client, "life_tech", "Pass1234!")
        r_rel = tech_client.post(
            "/api/v1/operations/load/",
            {
                "pallet_number": "PAL-LIFE-1",
                "barcode": "BC-LIFE-1",
                "product_name": "Monitor",
                "quantity": 25,
                "destination_location": "D4",
            },
            format="json",
        )
        self.assertEqual(r_rel.status_code, 201)
        self.assertTrue(r_rel.json()["data"]["reloaded"])

        # Same Pallet row reused, updated details, 3 operations preserved
        self.assertEqual(Pallet.objects.filter(pallet_number="PAL-LIFE-1").count(), 1)
        pallet.refresh_from_db()
        self.assertEqual(pallet.id, original_id)
        self.assertEqual(pallet.status, PalletStatus.IN_STORAGE)
        self.assertEqual(pallet.location.code, "D4")
        self.assertEqual(pallet.product_name, "Monitor")
        self.assertEqual(pallet.quantity, 25)
        self.assertEqual(pallet.loaded_by, self.tech)

        from apps.operations.models import WarehouseOperation
        ops = list(
            WarehouseOperation.objects.filter(pallet=pallet).order_by("created_at")
        )
        self.assertEqual(len(ops), 3)
        self.assertEqual(ops[0].operation_type, "LOAD")
        self.assertEqual(ops[0].product_name, "Laptop")
        self.assertEqual(ops[0].quantity, 10)
        self.assertEqual(ops[1].operation_type, "UNLOAD")
        self.assertEqual(ops[2].operation_type, "LOAD")
        self.assertEqual(ops[2].product_name, "Monitor")
        self.assertEqual(ops[2].quantity, 25)


class TransferTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        _setup_locations()
        Shuttle.objects.get_or_create(
            identifier="SHUTTLE-001",
            defaults={"status": "IDLE", "battery_percentage": 85},
        )
        self.admin = _create_user("tr_admin", "Pass1234!", UserRole.ADMIN)
        self.auditor = _create_user("tr_auditor", "Pass1234!", UserRole.AUDITOR)
        _login(self.client, "tr_admin", "Pass1234!")
        self.client.post(
            "/api/v1/operations/load/",
            {
                "pallet_number": "PAL-TR-1",
                "barcode": "BC-TR-1",
                "product_name": "Server",
                "quantity": 5,
                "destination_location": "B2",
            },
            format="json",
        )
        self.client.post(
            "/api/v1/operations/load/",
            {
                "pallet_number": "PAL-TR-2",
                "barcode": "BC-TR-2",
                "product_name": "Switch",
                "quantity": 8,
                "destination_location": "C3",
            },
            format="json",
        )

    def test_successful_transfer(self):
        resp = self.client.post(
            "/api/v1/operations/transfer/",
            {
                "pallet_number": "PAL-TR-1",
                "source_location": "B2",
                "destination_location": "D4",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()["data"]
        self.assertEqual(data["source_location"], "B2")
        self.assertEqual(data["destination_location"], "D4")
        self.assertEqual(data["status"], "IN_STORAGE")
        self.assertIn("operation_id", data)

        pallet = Pallet.objects.get(pallet_number="PAL-TR-1")
        self.assertEqual(pallet.location.code, "D4")
        self.assertEqual(pallet.status, PalletStatus.IN_STORAGE)
        self.assertFalse(
            Pallet.objects.filter(location__code="B2", status=PalletStatus.IN_STORAGE).exists()
        )
        from apps.operations.models import WarehouseOperation
        self.assertTrue(
            WarehouseOperation.objects.filter(
                pallet=pallet, operation_type="TRANSFER"
            ).exists()
        )

    def test_transfer_to_occupied_destination_rejected(self):
        resp = self.client.post(
            "/api/v1/operations/transfer/",
            {
                "pallet_number": "PAL-TR-1",
                "source_location": "B2",
                "destination_location": "C3",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 409)
        self.assertEqual(
            Pallet.objects.get(pallet_number="PAL-TR-1").location.code, "B2"
        )

    def test_transfer_from_empty_or_wrong_source_rejected(self):
        resp = self.client.post(
            "/api/v1/operations/transfer/",
            {
                "pallet_number": "PAL-TR-1",
                "source_location": "E5",
                "destination_location": "D4",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 400)

    def test_transfer_same_location_rejected(self):
        resp = self.client.post(
            "/api/v1/operations/transfer/",
            {
                "pallet_number": "PAL-TR-1",
                "source_location": "B2",
                "destination_location": "B2",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 400)

    def test_transfer_a1_rejected(self):
        resp = self.client.post(
            "/api/v1/operations/transfer/",
            {
                "pallet_number": "PAL-TR-1",
                "source_location": "B2",
                "destination_location": "A1",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 400)

    def test_auditor_transfer_rejected(self):
        auditor_client = APIClient()
        _login(auditor_client, "tr_auditor", "Pass1234!")
        resp = auditor_client.post(
            "/api/v1/operations/transfer/",
            {
                "pallet_number": "PAL-TR-1",
                "source_location": "B2",
                "destination_location": "D4",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 403)

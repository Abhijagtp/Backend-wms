# IITB WMS — Design Decisions

## 1. Persistent Pallet Identity & Lifecycle
- **`pallet_number` is globally unique** and identifies a single physical pallet record across its entire lifecycle.
- **States**: `IN_STORAGE` (equivalent to `IN_STOCK`) and `UNLOADED`.
  - `IN_STORAGE`: Pallet is assigned to exactly one active storage location (`location IS NOT NULL`).
  - `UNLOADED`: Pallet has left warehouse stock (`location IS NULL`), while its `Pallet` row and operation history remain preserved in the database.
- **Database invariants** (enforced in `apps/inventory/models.py`):
  - `unique_in_storage_pallet_per_location`: Partial `UniqueConstraint` on `location` where `status='IN_STORAGE'`.
  - `pallet_status_location_consistency`: `CheckConstraint` requiring `(status='IN_STORAGE' AND location IS NOT NULL) OR (status='UNLOADED' AND location IS NULL)`.
  - `pallet_quantity_positive`: `CheckConstraint` requiring `quantity > 0`.

## 2. Unloading & Reloading Behaviour
- **Unloading** (`POST /api/v1/operations/unload/`) never deletes the `Pallet` row. It sets `status='UNLOADED'`, `location=NULL`, `unloaded_at`, and `unloaded_by`, and records an `UNLOAD` `WarehouseOperation` from the storage location to `A1`.
- **Reloading** (`POST /api/v1/operations/load/`):
  - If `pallet_number` does not exist, a new `Pallet` is created.
  - If `pallet_number` exists and is `IN_STORAGE`, the request is rejected (`409 Conflict`).
  - If `pallet_number` exists and is `UNLOADED`, the existing `Pallet` record is reused: its `barcode` must match the stored barcode (mismatch returns `400`), `product_name` and `quantity` may be updated for the new cycle, `status` becomes `IN_STORAGE`, `location` becomes the destination, and a new `LOAD` `WarehouseOperation` is appended.

## 3. A1 Transfer Point & Direct Transfer Operation
- **`A1` is transient**: Pallets enter (`LOAD`) and exit (`UNLOAD`) conceptually through `A1`, which never stores persistent inventory.
- **Direct Transfer** (`POST /api/v1/operations/transfer/`):
  - Moves an `IN_STORAGE` pallet directly from `source_location` to an empty, active `destination_location` in a single atomic transaction.
  - Executed as one logical storage-to-storage movement (not `UNLOAD` + `LOAD`) and recorded as `operation_type='TRANSFER'`.

## 4. Operation History & Snapshot Preservation
- `WarehouseOperation` uses `on_delete=models.PROTECT` on `pallet` so operation history cannot be cascade-deleted.
- Each `WarehouseOperation` stores `pallet_number`, `barcode`, `product_name`, and `quantity` at operation time, preserving historical product/quantity details even if the pallet is later reloaded with different contents.

## 5. Role Permissions
| Operation | ADMIN | TECHNICIAN | AUDITOR |
|-----------|:-----:|:----------:|:-------:|
| View map, locations, pallets, shuttle, history | ✅ | ✅ | ✅ |
| Load / Reload / Unload / Transfer | ✅ | ✅ | ❌ |
| Analytics overview, history, summary | ✅ | ❌ | ✅ |
| User management | ✅ | ❌ | ❌ |

## 6. Concurrency & Failure Handling
- All stock mutations (`load_pallet`, `unload_pallet`, `transfer_pallet`) run inside `transaction.atomic()`.
- On PostgreSQL, `select_for_update()` locks target locations (in deterministic PK order for transfers to prevent deadlocks) and pallet rows before validating and mutating state.
- On SQLite (local evaluation), `select_for_update()` is skipped (`connection.vendor == "sqlite"`) while `transaction.atomic()` and database constraints enforce consistency.
- Any validation or integrity failure rolls back the transaction and returns a structured JSON error without mutating warehouse state.

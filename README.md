# IITB Warehouse Management System (WMS) – Backend

A production-grade REST API for managing a 5×5 automated shuttle warehouse, built with Django, Django REST Framework, SimpleJWT, and drf-spectacular.

## Login Credentials

| Role | Username | Password | Access Level |
|---|---|---|---|
| **Admin** | `admin` | `admin` | Full access (warehouse operations, inventory, analytics, user management) |
| **Auditor** | `shubham` | `shubham@112` | Read-only access (warehouse map, inventory, operations history, analytics) |
| **Technician** | `abhi` | `abhi@112` | Warehouse operations (load, unload, transfer, inventory, live status) |

## Documentation

- [System Design & Engineering Decisions (`DESIGN.md`)](DESIGN.md)
- [AI-Assisted Development & Ownership (`AI_USAGE.md`)](AI_USAGE.md)
- Interactive OpenAPI / Swagger UI: `/api/docs/`

---

## 1. Project Overview

The IITB Warehouse Management System manages a single 5×5 grid warehouse (25 total positions):
- **A1** is the transient **transfer point** (not a persistent storage location).
- **24 positions** (`B1`–`E5`, `A2`–`A5`) are **storage locations**, each holding at most **1 pallet**.
- A single read-only shuttle (**`SHUTTLE-001`**) transfers pallets between `A1` and storage locations.
- Load and unload operations are processed **atomically and immediately** without physical hardware integration.

---

## 2. Technology Stack

- **Python**: 3.10+ (3.11+ recommended)
- **Framework**: Django, Django REST Framework (DRF)
- **Authentication**: `djangorestframework-simplejwt` (JWT with rotation & blacklisting)
- **Database**:
  - **Hosted**: PostgreSQL (Neon) via `DATABASE_URL`, `dj-database-url`, and `psycopg`
  - **Local Evaluation**: SQLite via `SQLITE_PATH`
- **Filtering & Search**: `django-filter`
- **CORS**: `django-cors-headers`
- **Environment**: `python-dotenv`
- **API Docs**: `drf-spectacular` (OpenAPI 3.0 + Swagger UI)

---

## 3. Architecture

The backend follows a modular Django architecture with clean separation of concerns:
- **Views (`views.py`)**: HTTP request/response handling, authentication, and permission enforcement.
- **Serializers (`serializers.py`)**: Input validation and output serialization.
- **Services (`services.py`)**: Core business logic, atomic transactions, and row-level locking.
- **Models (`models.py`)**: Normalized database schema with constraints and indexes.
- **Common (`apps/common/`)**: Shared permission classes, pagination, uniform response helpers, and exception handling.

---

## 4. Folder Structure

```text
Backend/
├── config/
│   ├── __init__.py
│   ├── asgi.py
│   ├── settings.py
│   ├── urls.py
│   └── wsgi.py
├── apps/
│   ├── __init__.py
│   ├── tests.py
│   ├── accounts/       # CustomUser, JWT auth, user management
│   ├── analytics/      # Overview, 7-day occupancy history, inventory summary
│   ├── common/         # Permissions, pagination, exception handler, utils
│   ├── inventory/      # Pallet model & read/search/filter endpoints
│   ├── operations/     # Load/Unload atomic workflows & operation history
│   ├── shuttle/        # Read-only Shuttle status
│   └── warehouse/      # 5x5 WarehouseLocation grid & seed_demo command
├── .env.example
├── evaluation.json
├── manage.py
├── requirements.txt
└── README.md
```

---

## 5. Python Version

Requires **Python 3.10+** (tested on Python 3.10.0; compatible with Python 3.11+).

---

## 6. Installation Instructions

```bash
cd Backend
python -m venv venv
# Windows:
venv\Scripts\activate
# Linux/macOS:
# source venv/bin/activate

pip install -r requirements.txt
```

---

## 7. Environment Configuration

Copy `.env.example` to `.env` and fill in your values (never commit `.env`):

```env
SECRET_KEY=replace-with-a-strong-secret-key
DEBUG=False
ALLOWED_HOSTS=localhost,127.0.0.1
CORS_ALLOWED_ORIGINS=http://localhost:5173

# PostgreSQL (Neon) - leave unset/commented to use SQLite
# DATABASE_URL=postgresql://USER:PASSWORD@HOST/DBNAME?sslmode=require

# SQLite path (used when DATABASE_URL is not set)
SQLITE_PATH=./db.sqlite3

# Required for python manage.py seed_demo
EVAL_ADMIN_USERNAME=admin
EVAL_ADMIN_PASSWORD=your-secure-password
EVAL_AUDITOR_USERNAME=auditor
EVAL_AUDITOR_PASSWORD=your-secure-password
EVAL_TECHNICIAN_USERNAME=technician
EVAL_TECHNICIAN_PASSWORD=your-secure-password
```

---

## 8. Switching Between Neon PostgreSQL and SQLite

Database selection in `config/settings.py` is automatic:

### Neon PostgreSQL Setup (Hosted / Production)
Set `DATABASE_URL` in your environment:
```env
DATABASE_URL=postgresql://USER:PASSWORD@ep-xyz.region.aws.neon.tech/neondb?sslmode=require
```
`dj-database-url` parses `DATABASE_URL` with `psycopg` and enforces `sslmode=require`.

### SQLite Setup (Local Evaluation)
Ensure `DATABASE_URL` is **unset** or empty. Optionally set `SQLITE_PATH`:
```env
SQLITE_PATH=./db.sqlite3
```
If `SQLITE_PATH` is omitted, it defaults to `Backend/db.sqlite3`.

---

## 9. Migration Commands

```bash
python manage.py migrate --noinput
```

---

## 10. Seed Commands & Demo Account Variables

The `seed_demo` management command is **idempotent** and requires the following environment variables (it will fail with a clear error if any are missing):
- `EVAL_ADMIN_USERNAME` / `EVAL_ADMIN_PASSWORD`
- `EVAL_AUDITOR_USERNAME` / `EVAL_AUDITOR_PASSWORD`
- `EVAL_TECHNICIAN_USERNAME` / `EVAL_TECHNICIAN_PASSWORD`

Run seeding:
```bash
python manage.py seed_demo
```

This creates:
1. All **25 warehouse locations** (`A1`–`E5`), with `A1` marked as transfer point.
2. **`SHUTTLE-001`** (`IDLE`, 85% battery).
3. The **3 demo user accounts** with their respective roles.
4. **3 sample pallets** (`PLT-DEMO-001` at `B2`, `PLT-DEMO-002` at `C3`, `PLT-DEMO-003` at `D4`).
5. **7 days of end-of-day `OccupancySnapshot` history** (`occupied_count + free_count = 24`).

---

## 11. Running the Server

```bash
python manage.py runserver 127.0.0.1:8000 --noreload
```

---

## 12. API Endpoint Documentation

OpenAPI schema and interactive Swagger UI:
- `GET /api/schema/` – OpenAPI 3.0 schema
- `GET /api/docs/` – Swagger UI

Health check (public):
- `GET /health/` – Returns `{"status": "ok", "database": "connected"}`

### Authentication (`/api/v1/auth/`)
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | `/api/v1/auth/login/` | Public | Login with username & password, returns access + refresh JWT |
| POST | `/api/v1/auth/token/refresh/` | Public | Refresh access token |
| POST | `/api/v1/auth/logout/` | Authenticated | Blacklist refresh token |
| GET | `/api/v1/auth/me/` | Authenticated | Get current authenticated user |

### User Management (`/api/v1/users/`)
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | `/api/v1/users/` | Admin | List all users |
| POST | `/api/v1/users/` | Admin | Create user |
| GET | `/api/v1/users/{id}/` | Admin | Retrieve user details |
| PATCH | `/api/v1/users/{id}/` | Admin | Update user profile / role |
| POST | `/api/v1/users/{id}/reset-password/` | Admin | Reset user password |
| POST | `/api/v1/users/{id}/deactivate/` | Admin | Deactivate user (protects last active admin) |
| POST | `/api/v1/users/{id}/activate/` | Admin | Activate user |

### Warehouse (`/api/v1/warehouse/`)
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | `/api/v1/warehouse/map/` | Authenticated | Full 25-location grid with occupancy summary |
| GET | `/api/v1/warehouse/locations/` | Authenticated | Detailed list of all 25 locations |
| GET | `/api/v1/warehouse/locations/{code}/` | Authenticated | Single location details |
| GET | `/api/v1/warehouse/locations/{code}/pallet/` | Authenticated | Active pallet at location |

### Inventory (`/api/v1/pallets/`)
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | `/api/v1/pallets/` | Authenticated | List pallets (filter: `status`, `location__code`; search: `pallet_number`, `barcode`, `product_name`) |
| GET | `/api/v1/pallets/{id}/` | Authenticated | Pallet details by UUID |
| GET | `/api/v1/pallets/by-number/{pallet_number}/` | Authenticated | Pallet details by pallet number |
| GET | `/api/v1/pallets/by-barcode/{barcode}/` | Authenticated | Pallet details by barcode |

### Stock Operations (`/api/v1/operations/`)
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | `/api/v1/operations/load/` | Admin, Technician | Load new pallet or reload `UNLOADED` pallet from `A1` to storage location |
| POST | `/api/v1/operations/unload/` | Admin, Technician | Unload pallet from storage location to `A1` (preserves Pallet record) |
| POST | `/api/v1/operations/transfer/` | Admin, Technician | Direct atomic transfer of `IN_STORAGE` pallet between storage locations |
| GET | `/api/v1/operations/` | Authenticated | Operation history (filter: `operation_type`, `performed_by__username`, `source_location__code`, `destination_location__code`) |
| GET | `/api/v1/operations/{id}/` | Authenticated | Operation detail by UUID |

### Shuttle (`/api/v1/shuttle/`)
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | `/api/v1/shuttle/` | Authenticated | Shuttle info (read-only) |
| GET | `/api/v1/shuttle/status/` | Authenticated | Shuttle status & battery percentage |

### Analytics (`/api/v1/analytics/`)
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | `/api/v1/analytics/overview/` | Admin, Auditor | Capacity, occupancy %, active pallets, total quantity, shuttle status |
| GET | `/api/v1/analytics/occupancy-history/` | Admin, Auditor | 7-day end-of-day occupancy history + current day live state |
| GET | `/api/v1/analytics/inventory-summary/` | Admin, Auditor | Aggregated product counts and quantities |

---

## 13. Role Permission Matrix

| Capability | ADMIN | AUDITOR | TECHNICIAN |
|------------|:-----:|:-------:|:----------:|
| View warehouse map & locations | ✅ | ✅ | ✅ |
| View pallet details & shuttle status | ✅ | ✅ | ✅ |
| Load & Unload pallets | ✅ | ❌ | ✅ |
| View analytics & occupancy history | ✅ | ✅ | ❌ |
| Manage users & roles | ✅ | ❌ | ❌ |

---

## 14. Testing Instructions

```bash
python manage.py test
```

---

## 15. Deployment Instructions

1. Set `DEBUG=False`, a strong `SECRET_KEY`, `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, and `DATABASE_URL` (Neon PostgreSQL).
2. Run `python manage.py migrate --noinput`.
3. Set `EVAL_*` variables and run `python manage.py seed_demo`.
4. Serve with Gunicorn/Uvicorn (e.g., `gunicorn config.wsgi:application`).

---

## 16. Known Limitations & Notes

- **SQLite Concurrency**: `select_for_update()` is a no-op on SQLite. `transaction.atomic()` provides transaction isolation for local evaluation, whereas PostgreSQL enforces full row-level locking (`SELECT ... FOR UPDATE`) for concurrent load/unload requests.
- **Occupancy Snapshots**: Historical `OccupancySnapshot` records represent end-of-day occupancy for past calendar days. In production, a daily scheduled job would persist each day's snapshot at midnight; for the current day, `/api/v1/analytics/occupancy-history/` computes live state dynamically.

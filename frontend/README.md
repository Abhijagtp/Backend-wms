# WarehouseOS frontend

A React/TypeScript operations console for the existing Django WMS. It uses Vite, Tailwind design tokens, customized shadcn-style Radix primitives, TanStack Query/Table, React Router, Zustand, Motion, and an interactive native SVG warehouse map. The backend remains the authority for inventory, permissions, and operation results.

## Run locally

Use Node.js 22.12+ on the 22 LTS line, Node 24 LTS, or a newer supported LTS release.

1. Configure and start the existing Django backend separately, following the [backend repository's instructions](https://github.com/Abhijagtp/Backend-wms). For a local demo database, set the six `EVAL_*` username/password environment variables to values of your choosing, then run `python manage.py migrate` and `python manage.py seed_demo` in the backend checkout. Do not commit credentials.
2. Start Django, for example: `python manage.py runserver 0.0.0.0:8000` (configure `ALLOWED_HOSTS` for your environment). To use an existing deployment and its accounts, point the frontend at that deployment instead; a separate local SQLite database will not contain those accounts.
3. From the frontend directory (or the root of a standalone frontend checkout), run:

   ```sh
   npm ci
   cp .env.example .env   # optional; these are the defaults
   npm run dev -- --host 0.0.0.0
   ```

4. Open the Vite URL and sign in with one of the accounts you seeded.

`VITE_API_BASE_URL` defaults to `/api/v1`. Vite proxies `/api` and `/health` to `VITE_DEV_PROXY_TARGET` (default `http://127.0.0.1:8000`). This relative browser URL works in proxied preview environments too. To use a separate API origin in a deployment, set `VITE_API_BASE_URL` to that origin's `/api/v1` prefix and configure Django CORS accordingly; never use browser-facing `localhost` for a remote preview. Production hosting must provide the same-origin proxy or equivalent routing when using the default relative URL.

## Architecture and behavior

- `src/services`: typed API contracts, a centralized bearer-token client, refresh handling, errors, and query hooks.
- `src/store/auth-store.ts`: the current session. JWTs are kept in **sessionStorage** for reloads in the same tab because this backend returns tokens in JSON, not HttpOnly cookies. This is not an XSS-proof token store; production deployments should apply an appropriate CSP/XSS defenses and consider a server-supported HttpOnly-cookie/BFF design.
- `src/store/transfer-ui-store.ts`: selected location and a temporary, in-memory visual transfer only. It is not persisted. Query data is cleared when the authenticated account changes.
- `src/components/warehouse`: a calculated 5 × 5 SVG grid, accessible cells, transfer point, pallets, shuttle, route, location markers, and a single active animation. Motion values update the shuttle without rerendering the cell grid. Animation progress is based on elapsed wall time, so changing routes does not restart it; reduced-motion users receive a short static representation.
- `src/features`: overview, warehouse, inventory, operations, live status, analytics, users, settings, and login. Pages are code-split. TanStack Query owns backend data; the map and shuttle poll every five seconds while visible. Tables use server pagination where available.

A load or unload is submitted first. Only a successful Django response starts the visualization. The mutation response includes pallet/location status but **no operation UUID or operation status**; the frontend attempts to match the newly recorded history item and shows its actual reference/status only if returned. The confirmed map is refetched immediately, independently of the illustration. A browser reload fetches real state and never restores a visual transfer. Replays are explicitly labelled and never submit an operation. All routes are schematic and do not represent hardware telemetry.

## API and permissions

The frontend integrates `/auth/login/`, `/auth/token/refresh/`, `/auth/logout/`, `/auth/me/`, `/warehouse/map/`, `/warehouse/locations/{code}/`, `/pallets/` and pallet details/by-number, `/operations/`, operation details, `/operations/load/`, `/operations/unload/`, `/shuttle/status/`, all three `/analytics/` endpoints, and the `/users/` list/create/update/activate/deactivate/reset-password endpoints. API documentation is at Django's `/api/docs/`.

- **Admin:** all pages and operations.
- **Technician:** warehouse, inventory, operations, live status, and load/unload; no analytics or user management.
- **Auditor:** read-only warehouse/inventory/operations/live status and analytics; no operation actions.

The UI hides unavailable actions and guards routes, but Django permission classes are authoritative. A 403 receives a permission message. The custom backend refresh endpoint returns a new access token and the supplied refresh token (it does not rotate the refresh token in its current implementation). Logout calls the blacklist endpoint and always clears the local session, with a warning if server logout could not be confirmed.

### Backend limitations reflected in the UI

- There is no physical shuttle integration, notification feed, warehouse identifier, shuttle `updated_at` in the response, or operation-trend aggregate. Shuttle “last read” is a frontend fetch time, not telemetry.
- Operation search and type filters are server-side; status and UTC date filters apply **only to the current page**, because the API doesn't expose those filters. User listing is unpaginated, so its filters and pagination are local.
- A1 is not persistent storage and is excluded from the 24-location capacity/occupancy denominator. A storage location can hold one pallet. Load requires a unique pallet number and barcode, product name, positive quantity, and a free active destination; unload takes a location only.

## Screenshots

Captured against seeded demo data plus sample operations submitted to the API.

- [Operational overview](docs/overview.png)
- [Warehouse workspace](docs/warehouse.png)

## Checks

```sh
npm run build
npm test
```

For the optional browser smoke test, start both servers, install a Playwright Chromium browser (`npx playwright install chromium`), and provide seeded credentials via the environment:

```sh
E2E_ADMIN_USERNAME="$EVAL_ADMIN_USERNAME" E2E_ADMIN_PASSWORD="$EVAL_ADMIN_PASSWORD" \
E2E_AUDITOR_USERNAME="$EVAL_AUDITOR_USERNAME" E2E_AUDITOR_PASSWORD="$EVAL_AUDITOR_PASSWORD" \
E2E_TECHNICIAN_USERNAME="$EVAL_TECHNICIAN_USERNAME" E2E_TECHNICIAN_PASSWORD="$EVAL_TECHNICIAN_PASSWORD" \
npm run test:e2e
```

Set `E2E_ALLOW_MUTATIONS=1` only for a disposable demo database to exercise load, shared transfer state, reload, and unload; these create an unloaded pallet and operation history. `E2E_BASE_URL` can override the frontend URL, and `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` can point to an existing Chromium executable. The auditor and technician checks are skipped if their credentials are not supplied.

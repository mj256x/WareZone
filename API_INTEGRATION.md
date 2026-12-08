# WareZone — API Integration & Reference Guide

This document explains the REST APIs used in **WareZone**, how the React frontend integrates with the Express backend, and how to interact with the endpoints directly.

---

## 1. API Architecture & Security Model

All WareZone business endpoints are served under the **`/api/v1`** prefix as JSON over HTTP(S), backed by **Node.js**, **Express (`~4.16.1`)**, and **Mongoose (`^9.12.1`)** connected to **MongoDB Atlas (`WareZoneDB`)**.

### 1.1 Authentication & Token Lifecycle
WareZone uses a **dual-token session model** implemented with Node's built-in `crypto` module:

- **Password Hashing (`backend/utils/passwords.js`):** 16-byte random salt + `crypto.scryptSync(password, salt, 64)`, stored as `salt:hexDigest` and verified with `crypto.timingSafeEqual`.
- **Access Token (`backend/utils/authTokens.js`):** HMAC-SHA256 signed payload `{ sub, role, typ: "access", iat, exp }` with a **15-minute** TTL (`900` seconds). Sent in the `Authorization: Bearer <token>` header and stored **only in memory** inside Zustand (`authStore.js`) — never in `localStorage`.
- **Refresh Token Cookie:** HMAC-SHA256 signed payload `{ sub, typ: "refresh", iat, exp }` with a **7-day** TTL (`604800` seconds), stored in an **`HttpOnly`** cookie named **`erp_refresh`**:
  - `httpOnly: true` (inaccessible to JavaScript / XSS)
  - `sameSite: 'lax'`
  - `path: '/api/v1/auth'` (sent only to auth endpoints)
  - `secure: process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production'`

```text
Browser (React SPA)                          Express API (/api/v1)
       │                                              │
       ├── POST /auth/login {email, password} ───────▶│ Verify scrypt hash
       │◀─ 200 { accessToken, user } + Set-Cookie ────┤ Issue 15m Bearer + 7d HttpOnly cookie
       │                                              │
       ├── GET /products (Authorization: Bearer ...) ─▶│ attachUser -> requireAuth -> controller
       │◀─ 401 { code: "TOKEN_EXPIRED" } ─────────────┤
       │                                              │
       ├── POST /auth/refresh (Cookie: erp_refresh) ─▶│ Verify refresh cookie & active user
       │◀─ 200 { accessToken, user } + Set-Cookie ────┤ Rotate tokens
       │                                              │
       └── Retry original GET /products ─────────────▶│ 200 OK
```

### 1.2 Role-Based Access Control (RBAC)
Every request passes through `attachUser` (which resolves `req.user` from the Bearer token and loads permissions from `utils/permissions.js`). All routes beneath `/api/v1` (except `/auth/login`, `/auth/refresh`, `/auth/logout`) require `requireAuth`. Role-restricted routes enforce `requirePermission('<permission>')`.

| Role Code | Assigned Permissions |
|---|---|
| `ADMIN` | All 26 permissions (`users:*`, `settings:manage`, `audit:read`, `products:*`, `units:manage`, `warehouses:manage`, `inventory:*`, `suppliers:*`, `purchase-orders:*`, `boms:*`, `production:*`, `work-orders:*`, `quality:*`, `reports:read`) |
| `INVENTORY_MANAGER` | `products:read`, `products:manage`, `inventory:read`, `inventory:adjust`, `warehouses:manage`, `reports:read` |
| `PROCUREMENT_OFFICER` | `products:read`, `inventory:read`, `suppliers:read`, `suppliers:manage`, `purchase-orders:read`, `purchase-orders:manage`, `purchase-orders:receive`, `reports:read` |
| `PRODUCTION_MANAGER` | `products:read`, `inventory:read`, `boms:read`, `boms:manage`, `production:read`, `production:manage`, `production:issue-materials`, `work-orders:read`, `work-orders:execute`, `quality:read`, `reports:read` |
| `QUALITY_INSPECTOR` | `products:read`, `production:read`, `work-orders:read`, `quality:read`, `quality:inspect`, `quality:decide`, `reports:read` |
| `OPERATOR` | `products:read`, `production:read`, `work-orders:read`, `work-orders:execute` |

---

## 2. How the APIs Are Integrated (Frontend ↔ Backend)

### 2.1 Origin & Proxy Strategy
- **Development:** `frontend/vite.config.js` proxies `/api/*` from `http://localhost:5173` to `http://localhost:5000` (`VITE_DEV_API_TARGET`), allowing `credentials: 'include'` cookies to behave as same-origin requests.
- **Production:** `backend/app.js` serves `../frontend/dist` directly via `express.static` and includes a wildcard React Router fallback (`app.get('*', ...)`), so both API and SPA run from a single origin. CORS allowlisting (`CLIENT_ORIGIN`) also supports comma-separated origins with `credentials: true`.

### 2.2 Centralized HTTP Client (`frontend/src/services/apiClient.js`)
Every feature module calls the API exclusively through `apiClient`:
- **Base URL:** Configured via `VITE_API_BASE_URL` (defaults to `/api/v1`).
- **Headers & Credentials:** Automatically sends `Accept: application/json`, `Content-Type: application/json` (when a body is present), `credentials: 'include'`, `Authorization: Bearer <accessToken>` from `useAuthStore.getState()`, and optional `Idempotency-Key`.
- **Single-Flight Token Refresh:** If a non-auth request returns `401` with `code` in `['TOKEN_EXPIRED', 'UNAUTHORIZED', 'INVALID_TOKEN']`, `apiClient` invokes `refreshAccessToken()`. Concurrent failed requests share a single in-flight `refreshInFlight` promise, update `authStore`, and replay their original requests once.
- **Typed Methods:**
  - `apiClient.get(path, query, signal)` → unwraps `envelope.data`
  - `apiClient.getPaginated(path, query, signal)` → returns `{ items: data, meta }`
  - `apiClient.getEnvelope(path, query, signal)` → returns full envelope (used by Quality Checks for `meta.totals`)
  - `apiClient.post(path, body, options)` / `apiClient.patch(path, body)` → returns full response envelope

### 2.3 TanStack Query & Feature API Layer
Each domain module under `frontend/src/features/<feature>/` isolates transport from UI:
1. **`api.js`** maps domain operations to `apiClient` calls (`productsApi`, `inventoryApi`, `procurementApi`, `bomApi`, `productionApi`, `qualityApi`, `reportsApi`, `suppliersApi`, `usersApi`).
2. **`hooks.js`** wraps `api.js` in `useQuery` / `useMutation` hooks keyed via `frontend/src/services/queryKeys.js`, invalidating affected caches (such as inventory balances, movements, dashboard, and order details) after mutations succeed.
3. **Idempotency & Concurrency:** Stock-mutating UI forms generate a per-submission key with `newIdempotencyKey()` (`frontend/src/utils/idempotency.js`) and pass it in `Idempotency-Key`. On the backend, Purchase Order receiving and Production Order state transitions use Mongoose `__v` optimistic locking and atomic `$expr` balance filters to prevent double-posting or negative stock.

---

## 3. Standard Response & Error Envelopes

### Success Envelope (`backend/utils/http.js`)
```json
{
  "success": true,
  "data": { "...": "..." },
  "message": "OK",
  "meta": {
    "page": 1,
    "pageSize": 20,
    "total": 42,
    "totalPages": 3
  }
}
```
*(`meta` is included on paginated endpoints and `GET /quality-checks`.)*

### Error Envelope
```json
{
  "success": false,
  "message": "Request body, query or path parameters are invalid",
  "code": "VALIDATION_ERROR",
  "details": [
    { "field": "sku", "message": "SKU is required" }
  ]
}
```

### Common Error Codes
| HTTP Status | `code` | Meaning |
|---|---|---|
| `400` | `VALIDATION_ERROR` | Invalid JSON, missing/invalid body fields, or unit decimal precision violation |
| `401` | `UNAUTHORIZED` / `INVALID_CREDENTIALS` | Missing/expired token, invalid credentials, or inactive user |
| `403` | `FORBIDDEN` | Authenticated user lacks the required permission |
| `404` | `NOT_FOUND` | Invalid MongoDB ObjectId, missing record, or unmounted `/api` route |
| `409` | `DUPLICATE_RESOURCE` | Unique constraint conflict (SKU, email, supplier/warehouse/unit code, delivery note) |
| `409` | `CONCURRENT_MODIFICATION` | Optimistic lock (`__v`) mismatch — reload and retry |
| `409` | `INSUFFICIENT_STOCK` / `OVER_RECEIPT` / `INVALID_STATUS_TRANSITION` | Domain state or stock rule violation |
| `500` | `INTERNAL_ERROR` | Unexpected server error |

---

## 4. Complete API Endpoint Catalog (`/api/v1`)

### Authentication (`/api/v1/auth`)
| Method | Endpoint | Access | Request / Notes |
|---|---|---|---|
| `POST` | `/auth/login` | Public | Body: `{ email, password }`. Sets `erp_refresh` cookie; returns `{ accessToken, expiresIn, user }`. |
| `POST` | `/auth/refresh` | Cookie | Reads `erp_refresh` cookie; rotates access token & cookie. |
| `GET` | `/auth/me` | Authenticated | Returns current user `{ id, email, fullName, role, permissions, isActive, lastLoginAt }`. |
| `POST` | `/auth/logout` | Public | Clears `erp_refresh` cookie. |

### Users & Roles (`/api/v1/users`, `/api/v1/roles`)
| Method | Endpoint | Permission | Parameters / Body |
|---|---|---|---|
| `GET` | `/roles` | `users:read` | Lists the 6 system role definitions. |
| `GET` | `/users` | `users:read` | Query: `page`, `pageSize`, `sortBy`, `sortOrder`, `search`, `role`, `isActive`. |
| `POST` | `/users` | `users:manage` | Body: `{ email, fullName, role, password }` (min 4 chars). |
| `GET` | `/users/:id` | `users:read` | Returns user DTO. |
| `PATCH` | `/users/:id` | `users:manage` | Body: partial `{ email, fullName, role, password }`. Prevents removing last active admin. |
| `PATCH` | `/users/:id/status` | `users:manage` | Body: `{ isActive: boolean }`. Blocks self-deactivation and last-admin deactivation. |

### Master Data, Settings & Audit (`/api/v1/...`)
| Method | Endpoint | Notes |
|---|---|---|
| `GET` | `/settings` | Returns `{ companyName, currencyCode, timezone, updatedAt }`. |
| `PATCH` | `/settings` | Body: `{ companyName?, currencyCode? (3-letter ISO), timezone? }`. |
| `GET` | `/units-of-measure` | Lists active/inactive units sorted by `code`. |
| `POST` | `/units-of-measure` | Body: `{ code, name, decimalPlaces? (0-6) }`. |
| `GET` | `/audit-logs` | Query: `page`, `pageSize`, `action`, `entityType`, `entityId`, `userId`, `dateFrom`, `dateTo`. |

### Products (`/api/v1/products`)
| Method | Endpoint | Parameters / Body |
|---|---|---|
| `GET` | `/products` | Query: `page`, `pageSize`, `sortBy`, `sortOrder`, `search`, `productType` (`RAW_MATERIAL` \| `FINISHED_GOOD`), `isActive`. Returns aggregated stock across warehouses. |
| `GET` | `/products/:id` | Returns product + `stockByWarehouse[]`, `activeBom`, and `isInUse`. |
| `POST` | `/products` | Body: `{ sku, name, productType, uomId, description?, minStock?, standardCost? }`. |
| `PATCH` | `/products/:id` | Partial update (`sku` immutable; `productType` & `uomId` locked once `isInUse`). |
| `PATCH` | `/products/:id/status` | Body: `{ isActive: boolean }`. |

### Warehouses & Inventory (`/api/v1/warehouses`, `/api/v1/inventory`)
| Method | Endpoint | Parameters / Body |
|---|---|---|
| `GET` | `/warehouses` | Lists warehouses sorted by `code`. |
| `POST` | `/warehouses` | Body: `{ code, name, address?, isDefault?, isActive? }`. |
| `GET` / `PATCH` | `/warehouses/:id` | Fetch or update warehouse (default/stock-holding warehouses cannot be deactivated). |
| `GET` | `/inventory/balances` | Query: `page`, `pageSize`, `sortBy`, `sortOrder`, `warehouseId`, `productType`, `search`, `lowStockOnly`. |
| `GET` | `/inventory/movements` | Query: `page`, `pageSize`, `sortBy`, `sortOrder`, `productId`, `warehouseId`, `movementType`, `dateFrom`, `dateTo`. |
| `GET` | `/inventory/low-stock` | Query: `warehouseId`, `productType`. Returns items where `available < minStock`. |
| `POST` | `/inventory/adjustments` | Body: `{ warehouseId?, reasonCode, notes?, lines: [{ productId, quantity }] }`. `reasonCode`: `OPENING_BALANCE` \| `CYCLE_COUNT` \| `DAMAGE` \| `LOSS` \| `FOUND` \| `OTHER`. |

### Suppliers & Purchase Orders (`/api/v1/suppliers`, `/api/v1/purchase-orders`)
| Method | Endpoint | Parameters / Body |
|---|---|---|
| `GET` / `POST` | `/suppliers` | List (`page`, `pageSize`, `search`, `isActive`) or create supplier (`name`, optional `code`, contact fields). |
| `GET` / `PATCH` | `/suppliers/:id` | Fetch or update supplier (`code` immutable). |
| `GET` / `POST` | `/purchase-orders` | List (`status`, `supplierId`, `productionOrderId`, `search`) or create `DRAFT` PO (`supplierId`, `warehouseId?`, `productionOrderId?`, `expectedDate?`, `notes?`, `items: [{ productId, quantity, unitPrice? }]` — raw materials only). |
| `GET` / `PATCH` | `/purchase-orders/:id` | Fetch detail or update `DRAFT` PO. |
| `POST` | `/purchase-orders/:id/submit` | Transitions `DRAFT` → `SUBMITTED`. |
| `POST` | `/purchase-orders/:id/cancel` | Body: `{ reason }`. Allowed on `DRAFT`/`SUBMITTED` with zero receipts. |
| `GET` | `/purchase-orders/:id/receipts` | Lists goods receipts (`GR-xxxxxx`) for the PO. |
| `POST` | `/purchase-orders/:id/receipts` | Body: `{ deliveryNoteRef?, notes?, items: [{ purchaseOrderItemId, quantity }] }`. Increases raw-material stock (`PURCHASE_RECEIPT`) and updates PO to `PARTIALLY_RECEIVED` or `RECEIVED`. |

### Bills of Materials (`/api/v1/boms`)
| Method | Endpoint | Parameters / Body |
|---|---|---|
| `GET` / `POST` | `/boms` | List (`status`, `productId`, `search`) or create `DRAFT` single-level BOM (`productId`, `name?`, `notes?`, `items: [{ componentProductId, quantityPerUnit, wastePercent? }]`). |
| `GET` / `PATCH` | `/boms/:id` | Fetch detail (incl. `estimatedUnitMaterialCost`) or update `DRAFT` BOM. |
| `POST` | `/boms/:id/activate` | Activates `DRAFT` BOM and archives any prior `ACTIVE` BOM for that product. |
| `POST` | `/boms/:id/new-version` | Clones BOM into a new `DRAFT` version (`version + 1`). |
| `GET` | `/boms/:id/requirements` | Query: `quantity` (required), `warehouseId?`. Computes required quantities, available stock, and shortages. |

### Production Orders & Work Orders (`/api/v1/production-orders`, `/api/v1/work-orders`)
| Method | Endpoint | Parameters / Body |
|---|---|---|
| `GET` / `POST` | `/production-orders` | List (`status`, `search`) or create `DRAFT` order (`productId`, `quantity`, `warehouseId?`, `plannedStartDate?`, `plannedEndDate?`, `notes?`) using the active BOM snapshot. |
| `GET` | `/production-orders/:id` | Returns order detail, BOM snapshot `materials[]`, `workOrders[]`, `qualityChecks[]`, `purchaseOrders[]`, and `quality` inspection pool counts. |
| `POST` | `/production-orders/:id/plan` | Body: `{ plannedStartDate?, plannedEndDate?, operations?: [{ operationName, workCenter? }] }`. Transitions `DRAFT` → `PLANNED` and generates sequential Work Orders. |
| `POST` | `/production-orders/:id/check-materials` | Read-only check returning `allAvailable`, `sufficient[]`, `shortages[]`, and `onOrder`. |
| `POST` | `/production-orders/:id/release` | Transitions `PLANNED` → `RELEASED`. Atomically reserves 100% of required materials or rolls back with `409 INSUFFICIENT_STOCK`. |
| `POST` | `/production-orders/:id/start` | Transitions `RELEASED` → `IN_PROGRESS`. |
| `POST` | `/production-orders/:id/issue-materials` | Body: `{ lines?: [{ materialId, quantity }] }` (defaults to all open reservations). Consumes reserved stock (`PRODUCTION_ISSUE`). |
| `POST` | `/production-orders/:id/complete` | Body: `{ quantityProduced, notes? }`. Requires all Work Orders completed & all materials issued. Moves order to `PENDING_QC` (posts **no** stock). |
| `POST` | `/production-orders/:id/cancel` | Body: `{ reason }`. Cancels order/open work orders and releases unissued reservations. |
| `GET` | `/work-orders` | Query: `status`, `productionOrderId`, `activeOnly`, `search`. |
| `GET` | `/work-orders/:id` | Fetch single work order. |
| `POST` | `/work-orders/:id/start` | Starts work order (`PENDING` → `IN_PROGRESS`) when prior sequence steps are complete and production order is `IN_PROGRESS`. |
| `POST` | `/work-orders/:id/complete` | Body: `{ completedQuantity? }`. Marks operation `COMPLETED`. |

### Quality Control (`/api/v1/quality-checks`)
| Method | Endpoint | Parameters / Body |
|---|---|---|
| `GET` | `/quality-checks` | Query: `status`, `result`, `productionOrderId`, `search`. Returns `meta.totals` (`inspected`, `accepted`, `rejected`). |
| `POST` | `/quality-checks` | Body: `{ productionOrderId, inspectedQuantity, acceptedQuantity, rejectedQuantity, result, defectNotes?, notes? }`. `result`: `PASS` \| `PARTIAL_PASS` \| `FAIL` \| `REWORK` \| `SCRAP`. |
| `GET` | `/quality-checks/:id` | Returns check detail + linked `stockMovement` if approved. |
| `POST` | `/quality-checks/:id/approve` | Body: `{ notes? }`. Atomically approves `PENDING` check, posts `PRODUCTION_RECEIPT` for `acceptedQuantity`, and completes the Production Order when all output is judged. |
| `POST` | `/quality-checks/:id/reject` | Body: `{ reason }`. Voids `PENDING` inspection record without posting stock. |

### Dashboard & Reports (`/api/v1/dashboard/summary`, `/api/v1/reports/*`)
| Method | Endpoint | Query Parameters / Output |
|---|---|---|
| `GET` | `/dashboard/summary` | Returns KPI counts, top 10 low-stock items, recent movements, active production orders, pending QC checks, and procurement open value. |
| `GET` | `/reports/inventory` | Query: `warehouseId`, `productType`. Returns stock valuation totals, breakdown by type, and line items. |
| `GET` | `/reports/production` | Query: `dateFrom`, `dateTo`. Returns status counts, quality yield %, order summary, and material consumption totals. |
| `GET` | `/reports/procurement` | Query: `dateFrom`, `dateTo`, `supplierId`. Returns spend by supplier and open PO lines. |

---

## 5. How to Interact with the API (`curl` & Frontend Examples)

### 5.1 Sign In and Store the Refresh Cookie
```bash
curl -s -c cookies.txt -X POST http://localhost:5000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@warezone.local","password":"<your-password>"}'
```
Save the returned `data.accessToken` as `TOKEN`:
```bash
export TOKEN="<paste-access-token-here>"
```

### 5.2 Fetch Units of Measure & Create a Raw Material Product
```bash
# 1. Get available units (e.g., copy the id for PCS or KG)
curl -s http://localhost:5000/api/v1/units-of-measure \
  -H "Authorization: Bearer $TOKEN"

# 2. Create a raw material product
curl -s -X POST http://localhost:5000/api/v1/products \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "sku": "RM-OAK-001",
    "name": "Oak Timber Plank",
    "productType": "RAW_MATERIAL",
    "uomId": "<unit-object-id>",
    "minStock": 25,
    "standardCost": 120
  }'
```

### 5.3 Refresh an Expired Access Token
```bash
curl -s -b cookies.txt -c cookies.txt -X POST http://localhost:5000/api/v1/auth/refresh
```

### 5.4 Frontend Feature Integration Example
```js
import { apiClient } from '@/services/apiClient';
import { newIdempotencyKey } from '@/utils/idempotency';

// Fetch paginated products
const { items, meta } = await apiClient.getPaginated('/products', {
  page: 1,
  pageSize: 20,
  productType: 'RAW_MATERIAL',
});

// Perform an idempotent stock-changing action (e.g., approve QC inspection)
const key = newIdempotencyKey('qc-approve');
const result = await apiClient.post(`/quality-checks/${checkId}/approve`, {
  notes: 'Batch passed visual and dimensional inspection',
}, { idempotencyKey: key });
```

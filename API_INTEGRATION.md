# WareZone — API Integration Guide

This guide explains how the **WareZone** API works, how the tech stack changed from the older version (`Manufacturing-ERP`) to the newer version (`WareZone1`), how the React frontend talks to the Express backend, and how you can test and use the endpoints yourself.

---

## 1. API Tech Comparison: Old Version vs. New Version (`WareZone1`)

When you look at both project archives, there is an important technical story:

| Area | Older Version (`Manufacturing-ERP`) | Newer Version (`WareZone1`) |
|---|---|---|
| **Design Docs vs. Actual Code** | Included an older `docs/` folder describing **PostgreSQL 16 + Express 5 + TypeScript + `pg` + Zod + Argon2id + Swagger**, while the actual server code in `backend/` had already been rewritten in **Express 4 + Mongoose**. | Removed the outdated `docs/` files and standardized completely on **Node.js + Express 4 (`~4.16.1`) + CommonJS + Mongoose 9 (`^9.12.1`)**. |
| **Database** | Connected to a local MongoDB instance (`mongodb://127.0.0.1:27017/...`). | Connects to cloud **MongoDB Atlas** (`WareZoneDB`) via `MONGO_URI`. |
| **How Frontend & API Meet** | In dev, Vite proxied `/api` to port `5000`; `app.js` only served `backend/public`. | `backend/app.js` now also serves `../frontend/dist` and falls back to `index.html` (`app.get('*', ...)`), so production runs from a single origin. |
| **Auth & Cookies** | Used `COOKIE_SECURE=false` and placeholder `JWT_SECRET` in `.env`, plus plaintext `ADMIN_*` env values. | Uses a strong generated `JWT_SECRET`, sets `COOKIE_SECURE=true`, and uses `crypto.scrypt` + HMAC-SHA256 JWT tokens. |
| **API Contract** | All endpoints under `/api/v1` returning `{ success, data, message, meta? }`. | Keeps the exact same `/api/v1` JSON envelope so every React feature module works seamlessly. |

> **Repo Status Note:** On the current `main` branch of this Git repository, `backend/app.js` mounts `/api/v1/auth`, `/api/v1/users`, `/api/v1/roles`, and `/api/v1/products` (with `routes/masterData.js` and the remaining feature controllers present in the full `WareZone1` release).

---

## 2. How the Frontend and Backend Are Integrated

### Base URL & Single-Origin Setup
All backend business endpoints live under **`/api/v1`**.

1. **In Development (`npm run dev`):**
   - React runs on `http://localhost:5173`.
   - `frontend/vite.config.js` proxies every `/api` request to `http://localhost:5000` (or `VITE_DEV_API_TARGET`).
   - Because the browser only talks to `localhost:5173`, the `erp_refresh` cookie works without cross-site cookie headaches.
2. **In Production (`npm start` after `npm run build`):**
   - `backend/app.js` serves the compiled React files from `frontend/dist`.
   - Requests starting with `/api` hit Express routes (or return JSON `404`), and all other `GET` URLs serve `frontend/dist/index.html` for React Router.
3. **CORS:**
   - Configured in `backend/app.js` using `CLIENT_ORIGIN` (comma-separated list, defaulting to `http://localhost:5173,http://127.0.0.1:5173`) with `credentials: true`.

### Centralized HTTP Client (`frontend/src/services/apiClient.js`)
Every feature in the React app (`products`, `inventory`, `procurement`, `bom`, `production`, `quality`, `reports`, `users`, `suppliers`) calls **`apiClient`** instead of calling `fetch` directly. Here is what `apiClient.js` handles automatically:

- **Adds Auth Header:** Reads the short-lived `accessToken` from the in-memory Zustand store (`useAuthStore`) and attaches `Authorization: Bearer <token>`.
- **Sends Cookies:** Always sends `credentials: 'include'` so the browser attaches the `HttpOnly` refresh cookie (`erp_refresh`) on `/api/v1/auth/*` calls.
- **Auto-Refreshes Expired Tokens:** If an API call returns `401` with code `TOKEN_EXPIRED`, `UNAUTHORIZED`, or `INVALID_TOKEN`, `apiClient` calls `POST /api/v1/auth/refresh` once (shared across concurrent requests via `refreshInFlight`), updates the token, and automatically retries the failed request.
- **Idempotency Keys:** For stock-changing actions (like Goods Receipts, Stock Adjustments, Production Release, Material Issue, and QC Approval), `newIdempotencyKey()` in `frontend/src/utils/idempotency.js` generates a unique `Idempotency-Key` header per form session.
- **Standardized Errors:** Throws an `ApiError` containing `status`, `code`, `message`, and `details` so forms can map backend field errors straight onto inputs.

### React Query Integration (`features/*/api.js` & `hooks.js`)
Each feature folder follows a clean 2-layer pattern:
1. `api.js` — thin wrapper calling `apiClient.get`, `apiClient.getPaginated`, `apiClient.getEnvelope`, `apiClient.post`, or `apiClient.patch`.
2. `hooks.js` — TanStack Query `useQuery` and `useMutation` hooks using keys from `frontend/src/services/queryKeys.js` to fetch data and invalidate caches after mutations.

---

## 3. Response & Error Format

Every API response uses a consistent JSON envelope (`backend/utils/http.js`):

### Success Response
```json
{
  "success": true,
  "data": { ... },
  "message": "OK",
  "meta": {
    "page": 1,
    "pageSize": 20,
    "total": 45,
    "totalPages": 3
  }
}
```
*(Note: `meta` is included on paginated list endpoints.)*

### Error Response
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
| `400` | `VALIDATION_ERROR` | Missing or invalid body/query/path fields |
| `401` | `UNAUTHORIZED` / `INVALID_CREDENTIALS` | Not signed in, expired token, or wrong email/password |
| `403` | `FORBIDDEN` | Signed in, but user role lacks the required permission |
| `404` | `NOT_FOUND` | Invalid Mongo ObjectId or record does not exist |
| `409` | `DUPLICATE_RESOURCE` | Unique field conflict (e.g., SKU, email, supplier code, delivery note) |
| `409` | `INSUFFICIENT_STOCK` | Not enough available (unreserved) stock |
| `409` | `INVALID_STATUS_TRANSITION` | Action is not allowed in the document's current status |
| `409` | `CONCURRENT_MODIFICATION` | Another user modified the record first (`__v` mismatch) |
| `500` | `INTERNAL_ERROR` | Unexpected server error |

---

## 4. Authentication & Permissions

1. **Login (`POST /api/v1/auth/login`):**
   - Backend verifies password using `crypto.scrypt` (`salt:hash`).
   - Returns a **15-minute** HMAC-SHA256 `accessToken` in JSON (`data.accessToken`) and sets a **7-day** `HttpOnly` cookie named `erp_refresh` scoped to `/api/v1/auth`.
2. **Authenticated Requests:**
   - Send `Authorization: Bearer <accessToken>`.
   - `attachUser` middleware verifies the token and loads the latest user & permissions from MongoDB on every request.
3. **Roles (`backend/utils/permissions.js`):**
   - `ADMIN` — all permissions (`*`)
   - `INVENTORY_MANAGER` — products, inventory, warehouses, reports
   - `PROCUREMENT_OFFICER` — suppliers, purchase orders, goods receiving, reports
   - `PRODUCTION_MANAGER` — BOMs, production orders, work orders, quality read, reports
   - `QUALITY_INSPECTOR` — quality inspections & approvals, production/work-order read, reports
   - `OPERATOR` — view products/production orders and execute work orders

---

## 5. Complete API Endpoints Reference (`WareZone1`)

Base path: `/api/v1`

### Auth (`routes/auth.js`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/auth/login` | Public | Sign in with `{ email, password }`; returns `accessToken` + sets `erp_refresh` cookie |
| `POST` | `/auth/refresh` | Cookie | Exchanges `erp_refresh` cookie for a new `accessToken` and rotated cookie |
| `GET` | `/auth/me` | Authenticated | Returns current user profile and `permissions[]` |
| `POST` | `/auth/logout` | Public | Clears `erp_refresh` cookie |

### Users & Roles (`routes/users.js`, `routes/roles.js`)
| Method | Endpoint | Permission | Description |
|---|---|---|---|
| `GET` | `/roles` | `users:read` | List available RBAC roles |
| `GET` | `/users` | `users:read` | Paginated users (`search`, `role`, `isActive`, `page`, `pageSize`, `sortBy`, `sortOrder`) |
| `POST` | `/users` | `users:manage` | Create user (`email`, `fullName`, `role`, `password`) |
| `GET` | `/users/:id` | `users:read` | Get user by ID |
| `PATCH` | `/users/:id` | `users:manage` | Update user fields (empty password keeps existing) |
| `PATCH` | `/users/:id/status` | `users:manage` | Activate/deactivate user (`{ isActive }`) |

### Products (`routes/products.js`)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/products` | Authenticated | Paginated products with aggregated stock (`search`, `productType`, `isActive`, `page`, `pageSize`, `sortBy`, `sortOrder`) |
| `POST` | `/products` | Authenticated | Create product (`sku`, `name`, `productType`, `uomId`, `minStock`, `standardCost`, `description`) |
| `GET` | `/products/:id` | Authenticated | Product details + `stockByWarehouse`, `activeBom`, `isInUse` |
| `PATCH` | `/products/:id` | Authenticated | Update product (`sku` is immutable; `productType`/`uomId` lock once used) |
| `PATCH` | `/products/:id/status` | Authenticated | Activate/deactivate product (`{ isActive }`) |

### Master Data, Settings & Audit (`routes/masterData.js`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/settings` | Get `companyName`, `currencyCode`, `timezone` |
| `PATCH` | `/settings` | Update company settings (`currencyCode` must be 3-letter ISO code) |
| `GET` | `/units-of-measure` | List Units of Measure (`PCS`, `SET`, `BOX`, `KG`, `M`, `M2`, `L`, etc.) |
| `POST` | `/units-of-measure` | Create unit (`code`, `name`, `decimalPlaces` 0–6) |
| `GET` | `/audit-logs` | Paginated audit trail (`action`, `entityType`, `entityId`, `userId`, `dateFrom`, `dateTo`) |

### Warehouses & Inventory (`routes/masterData.js`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/warehouses` | List all warehouses |
| `POST` | `/warehouses` | Create warehouse (`code`, `name`, `address`, `isDefault`, `isActive`) |
| `GET` | `/warehouses/:id` | Get warehouse details |
| `PATCH` | `/warehouses/:id` | Update warehouse (cannot deactivate default or non-empty warehouse) |
| `GET` | `/inventory/balances` | Paginated stock balances (`warehouseId`, `productType`, `search`, `lowStockOnly`) |
| `GET` | `/inventory/movements` | Append-only movement ledger (`productId`, `warehouseId`, `movementType`, `dateFrom`, `dateTo`) |
| `GET` | `/inventory/low-stock` | Products where `available < minStock` (`warehouseId`, `productType`) |
| `POST` | `/inventory/adjustments` | Multi-line stock adjustment (`warehouseId`, `reasonCode`, `notes`, `lines: [{ productId, quantity }]`) |

### Suppliers & Procurement (`routes/masterData.js`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/suppliers` | Paginated suppliers with open PO counts (`search`, `isActive`) |
| `POST` | `/suppliers` | Create supplier (auto-generates `SUP-xxxxxx` if `code` omitted) |
| `GET` | `/suppliers/:id` | Get supplier details |
| `PATCH` | `/suppliers/:id` | Update supplier (`code` is immutable) |
| `GET` | `/purchase-orders` | Paginated POs (`status`, `supplierId`, `productionOrderId`, `search`) |
| `POST` | `/purchase-orders` | Create `DRAFT` PO (`supplierId`, `warehouseId`, `items: [{ productId, quantity, unitPrice }]`) |
| `GET` | `/purchase-orders/:id` | PO details + items + `receiptCount` |
| `PATCH` | `/purchase-orders/:id` | Edit a `DRAFT` PO |
| `POST` | `/purchase-orders/:id/submit` | Move `DRAFT` -> `SUBMITTED` |
| `POST` | `/purchase-orders/:id/cancel` | Cancel `DRAFT`/`SUBMITTED` PO with `{ reason }` (blocked if receipts exist) |
| `GET` | `/purchase-orders/:id/receipts` | List Goods Receipts for a PO |
| `POST` | `/purchase-orders/:id/receipts` | Receive goods (`deliveryNoteRef`, `notes`, `items: [{ purchaseOrderItemId, quantity }]`); increases stock |

### Bills of Materials (`routes/masterData.js`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/boms` | Paginated BOMs (`status`, `productId`, `search`) |
| `POST` | `/boms` | Create `DRAFT` BOM for a `FINISHED_GOOD` (`productId`, `name`, `notes`, `items: [{ componentProductId, quantityPerUnit, wastePercent }]`) |
| `GET` | `/boms/:id` | BOM details + `estimatedUnitMaterialCost` |
| `PATCH` | `/boms/:id` | Edit a `DRAFT` BOM |
| `POST` | `/boms/:id/activate` | Activate BOM and archive any previously active version for that product |
| `POST` | `/boms/:id/new-version` | Clone BOM into a new `DRAFT` version |
| `GET` | `/boms/:id/requirements` | Check component availability & shortages (`?quantity=&warehouseId=`) |

### Production Orders & Work Orders (`routes/masterData.js`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/production-orders` | Paginated production orders (`status`, `search`) |
| `POST` | `/production-orders` | Create `DRAFT` order from active BOM (`productId`, `quantity`, `warehouseId`, `plannedStartDate`, `plannedEndDate`) |
| `GET` | `/production-orders/:id` | Full order details, BOM snapshot materials, work orders, QC checks, linked POs |
| `POST` | `/production-orders/:id/plan` | Move `DRAFT` -> `PLANNED` and generate sequential Work Orders |
| `POST` | `/production-orders/:id/check-materials` | Read-only check of material availability and shortages |
| `POST` | `/production-orders/:id/release` | Move `PLANNED` -> `RELEASED` and atomically reserve all required materials |
| `POST` | `/production-orders/:id/start` | Move `RELEASED` -> `IN_PROGRESS` |
| `POST` | `/production-orders/:id/issue-materials` | Consume reserved stock (`{ lines? }` or all open reservations) |
| `POST` | `/production-orders/:id/complete` | Move `IN_PROGRESS` -> `PENDING_QC` (`{ quantityProduced, notes }`) after all work orders & issues finish |
| `POST` | `/production-orders/:id/cancel` | Cancel order, release open reservations, and cancel pending work orders (`{ reason }`) |
| `GET` | `/work-orders` | List shop-floor work orders (`status`, `productionOrderId`, `activeOnly`, `search`) |
| `GET` | `/work-orders/:id` | Get single work order |
| `POST` | `/work-orders/:id/start` | Start work order (enforces sequential order while production is `IN_PROGRESS`) |
| `POST` | `/work-orders/:id/complete` | Complete work order (`{ completedQuantity }`) |

### Quality Control (`routes/masterData.js`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/quality-checks` | Paginated checks + aggregate totals in `meta.totals` (`status`, `result`, `productionOrderId`, `search`) |
| `POST` | `/quality-checks` | Record `PENDING` inspection (`productionOrderId`, `inspectedQuantity`, `acceptedQuantity`, `rejectedQuantity`, `result`, `defectNotes`) |
| `GET` | `/quality-checks/:id` | Inspection details + linked `stockMovement` |
| `POST` | `/quality-checks/:id/approve` | Atomically approve check (`{ notes }`) and post `PRODUCTION_RECEIPT` for `acceptedQuantity` |
| `POST` | `/quality-checks/:id/reject` | Void/reject pending check (`{ reason }`) without posting stock |

### Dashboard & Reports (`routes/masterData.js`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/dashboard/summary` | KPI counts, low-stock items, recent movements, active production, pending QC, procurement summary |
| `GET` | `/reports/inventory` | Stock valuation by product & warehouse (`warehouseId`, `productType`) |
| `GET` | `/reports/production` | Production status counts, quality yield %, and material consumption (`dateFrom`, `dateTo`) |
| `GET` | `/reports/procurement` | Supplier spend breakdown and open PO lines (`dateFrom`, `dateTo`, `supplierId`) |

---

## 6. How to Interact with the API (`curl` Examples)

### 1. Sign in and save the refresh cookie
```bash
curl -i -c cookies.txt -X POST http://localhost:5000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@warezone.local","password":"<your-password>"}'
```
Copy `data.accessToken` from the JSON response into an environment variable:
```bash
export TOKEN="<paste-accessToken-here>"
```

### 2. Verify your session (`GET /auth/me`)
```bash
curl http://localhost:5000/api/v1/auth/me \
  -H "Authorization: Bearer $TOKEN"
```

### 3. Refresh the access token using the `HttpOnly` cookie
```bash
curl -b cookies.txt -c cookies.txt -X POST http://localhost:5000/api/v1/auth/refresh
```

### 4. List products with search & pagination
```bash
curl "http://localhost:5000/api/v1/products?page=1&pageSize=10&search=chair" \
  -H "Authorization: Bearer $TOKEN"
```

### 5. Create a product
```bash
curl -X POST http://localhost:5000/api/v1/products \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "sku": "RM-WOOD-01",
    "name": "Oak Plank",
    "productType": "RAW_MATERIAL",
    "uomId": "<unit-object-id>",
    "minStock": 20,
    "standardCost": 150
  }'
```

### 6. Receive goods on a submitted Purchase Order
```bash
curl -X POST http://localhost:5000/api/v1/purchase-orders/<po-id>/receipts \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: po-receive-001" \
  -d '{
    "deliveryNoteRef": "DN-2026-101",
    "items": [
      { "purchaseOrderItemId": "<po-item-id>", "quantity": 50 }
    ]
  }'
```

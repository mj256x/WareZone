# WareZone

**Configurable Manufacturing & Warehouse ERP Platform — DEPI React.js Graduation Project**

WareZone is a full-stack Manufacturing & Warehouse Enterprise Resource Planning (ERP) web application designed for small and mid-sized manufacturing businesses. It centralizes product master data, multi-warehouse inventory balances, supplier procurement with partial goods receiving, versioned single-level Bills of Materials (BOMs), production orders with atomic material reservations, shop-floor work orders, quality-gated finished-goods intake, operational reporting, and role-based access control.

> **Project Documentation & API Guides**
> - **Project Documentation (PDF):** [docs/WareZone_Documentation.pdf](docs/WareZone_Documentation.pdf) — project concept, problem statement, objectives, workflow, RBAC matrix, and core features.
> - **API Integration Guide:** [API_INTEGRATION.md](API_INTEGRATION.md) — REST API architecture, frontend/backend integration (`apiClient` + TanStack Query + JWT/cookie refresh), endpoint catalog, and `curl` usage examples.

---

## Branding & Localization

- **System name:** the browser tab title, login page, sidebar and dashboard subtitle all use **Settings → Company name**. The default is **WareZone ERP**. Databases that already hold another company name keep it until it is changed in Settings.
- **Public brand endpoint:** `GET /api/v1/brand` returns only the company name (no sign-in required) so the login page can display it. All other business endpoints remain protected.
- **Bilingual user names:** user names follow the interface language (English / Arabic) in the header, dashboard greeting and users list. Administrators can set **Name in the other language** on the user form; if it is empty, the name is transliterated automatically (approximate). Names stored on operational records are shown as saved.

---

## Technologies Used

### Backend
- **Runtime:** Node.js (`>= 20.19.0`)
- **Framework:** Express (`~4.16.1`, CommonJS)
- **Database & ODM:** MongoDB / MongoDB Atlas (`WareZoneDB`) with Mongoose (`^9.12.1`)
- **Authentication & Security:** HMAC-SHA256 JWT (`crypto.createHmac`) + `crypto.scrypt` salted password hashing + HttpOnly refresh cookie (`erp_refresh`) + CORS (`credentials: true`)
- **Middleware & Tooling:** `cookie-parser`, `cors`, `dotenv`, `morgan`, `debug`
- **Testing:** Node.js built-in test runner (`node --test`)

### Frontend
- **UI Library:** React `19.3.1` + React DOM `19.3.1`
- **Build Tool:** Vite `8.3.7` (`@vitejs/plugin-react`)
- **Routing:** React Router `7.18.5` (lazy code-split routes + `ProtectedRoute`)
- **Server State:** TanStack Query (`@tanstack/react-query` `5.107.1`)
- **Client State:** Zustand (`5.1.0`) for in-memory auth session, toast queue, and persisted theme/locale preferences (`erp.theme`, `erp.locale` with EN LTR / AR RTL)
- **Forms & Validation:** React Hook Form (`7.91.0`), Zod (`4.6.7`), `@hookform/resolvers` (`7.0.5`)
- **Testing & Linting:** Vitest `5.1.0`, React Testing Library (`@testing-library/react` `16.3.3`), Playwright (`1.63.0`), ESLint `10.14.0`

---

## Dependencies

### Backend (`backend/package.json`)
| Package | Version | Purpose |
|---|---|---|
| `express` | `~4.16.1` | REST API server and static SPA hosting |
| `mongoose` | `^9.12.1` | MongoDB schemas, queries, and atomic updates |
| `cors` | `^2.8.6` | Origin allowlist and credentialed cross-origin requests |
| `cookie-parser` | `~1.4.4` | Parses HttpOnly `erp_refresh` cookies |
| `dotenv` | `^18.0.10` | Loads environment configuration from `backend/.env` |
| `morgan` | `~1.9.1` | HTTP request logging |
| `debug` | `~2.6.9` | Diagnostic debug logging |

### Frontend (`frontend/package.json`)
| Package | Version | Purpose |
|---|---|---|
| `react` / `react-dom` | `19.3.1` | Component rendering and DOM bindings |
| `react-router` | `7.18.5` | Data router and lazy-loaded protected routes |
| `@tanstack/react-query` | `5.107.1` | API caching, pagination, and mutation invalidation |
| `zustand` | `5.1.0` | Auth store, UI locale/theme store, toast store |
| `react-hook-form` | `7.91.0` | Performant form state management |
| `@hookform/resolvers` | `7.0.5` | Connects Zod schemas to React Hook Form |
| `zod` | `4.6.7` | Client-side schema validation |

**Frontend DevDependencies:** `vite` (`8.3.7`), `@vitejs/plugin-react` (`6.3.0`), `vitest` (`5.1.0`), `@playwright/test` (`1.63.0`), `@testing-library/react` (`16.3.3`), `@testing-library/jest-dom` (`7.0.1`), `@testing-library/dom` (`10.4.2`), `@testing-library/user-event` (`14.6.9`), `jsdom` (`31.0.0`), `eslint` (`10.14.0`), `@eslint/js` (`10.0.1`), `eslint-plugin-react-hooks` (`7.1.1`), `eslint-plugin-react-refresh` (`0.5.7`), `globals` (`17.14.0`).

---

## Project Structure

```text
WareZone/
├── backend/
│   ├── app.js                 # Express app, middleware, API mounts, SPA fallback, startup
│   ├── package.json
│   ├── controllers/           # Route handlers (auth, users, products, inventory, BOM, PO, production, QC, reports, audit)
│   ├── models/                # 16 Mongoose schemas (User, Product, StockBalance, StockMovement, Bom, PurchaseOrder, ProductionOrder, WorkOrder, QualityCheck, ...)
│   ├── routes/                # Express routers mounted under /api/v1
│   ├── services/              # Inventory ledger primitives, sequential number generator, audit logger
│   ├── utils/                 # HMAC JWT tokens, scrypt passwords, permissions matrix, HTTP helpers, bootstrap
│   └── tests/                 # Node --test unit tests
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js         # Vite + Vitest config with /api proxy to :5000
│   ├── playwright.config.js   # E2E browser test configuration
│   ├── src/
│   │   ├── app/               # App root, QueryClient/ErrorBoundary providers, lazy router
│   │   ├── components/        # Reusable UI primitives, DataTable, FilterBar, FormControls, ProtectedRoute
│   │   ├── features/          # Feature modules (auth, products, inventory, suppliers, procurement, bom, production, quality, reports, settings, users)
│   │   ├── hooks/             # useListParams, useMasterData, usePermission, useDebouncedValue, useBrandName
│   │   ├── layouts/           # AuthLayout & DashboardLayout (navigation + theme/locale toggles)
│   │   ├── services/          # apiClient.js, authService.js, queryKeys.js
│   │   ├── stores/            # authStore.js, uiStore.js, toastStore.js
│   │   └── utils/             # Formatting, idempotency key & display name helpers
│   └── tests/
│       ├── unit/              # Vitest component & client unit tests
│       └── e2e/               # Playwright end-to-end specs
├── docs/
│   └── WareZone_Documentation.pdf
├── API_INTEGRATION.md
└── README.md
```

---

## Prerequisites

- **Node.js:** `>= 20.19.0` (backend) and `>= 22.22.0` (recommended for frontend Vite 8 / Vitest 5)
- **npm:** `10.x` or later
- **MongoDB:** A MongoDB Atlas cluster connection string **or** a local MongoDB Community Server instance (`mongodb://127.0.0.1:27017/WareZoneDB`)

---

## Environment Setup

Create `.env` files in `backend/` and `frontend/` (these files are ignored by Git via `.gitignore` and must never be committed with real secrets).

### `backend/.env`
```env
NODE_ENV=development
PORT=5000
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/WareZoneDB
# Or for local MongoDB:
# MONGO_URI=mongodb://127.0.0.1:27017/WareZoneDB

CLIENT_ORIGIN=http://localhost:5173,http://127.0.0.1:5173
JWT_SECRET=<replace-with-at-least-32-byte-random-secret>
COOKIE_SECURE=false

# Optional: bootstrap initial administrator on first startup (remove after initialization)
ADMIN_NAME=System Administrator
ADMIN_EMAIL=admin@warezone.local
ADMIN_PASSWORD=<strong-initial-password>
```

> **Note:** Set `COOKIE_SECURE=true` only when serving over HTTPS in production. For local `http://localhost` development, keep `COOKIE_SECURE=false` and `NODE_ENV=development` so browsers accept the `erp_refresh` cookie over HTTP.

### `frontend/.env`
```env
# Keep as /api/v1 to use Vite's dev proxy or single-origin production serving
VITE_API_BASE_URL=/api/v1
```

---

## How to Run the Project

### 1. Install Dependencies
```bash
npm --prefix backend ci
npm --prefix frontend ci
```
*(Or use `npm --prefix backend install` / `npm --prefix frontend install`.)*

### 2. Run in Development Mode (Two Terminals)

**Terminal 1 — Start the Backend API (`http://localhost:5000`):**
```bash
npm --prefix backend start
```
On startup, the backend connects to MongoDB and runs `utils/bootstrap.js`, which idempotently seeds default units of measure (`PCS`, `SET`, `BOX`, `KG`, `M`, `M2`, `L`), default company settings, a default `MAIN` warehouse, and an optional initial admin user if `ADMIN_EMAIL` and `ADMIN_PASSWORD` are set.

**Terminal 2 — Start the Frontend Dev Server (`http://localhost:5173`):**
```bash
npm --prefix frontend run dev
```
Open <http://localhost:5173>. Vite proxies `/api` requests to `http://localhost:5000` (configurable via `VITE_DEV_API_TARGET`), ensuring same-origin cookie behavior during local development.

### 3. Build & Run in Production (Single-Origin Mode)

Express serves both `/api/v1` and the compiled React SPA (`frontend/dist`) from the same port:

```bash
# 1. Build the React frontend bundle into frontend/dist
npm --prefix frontend run build

# 2. Configure backend/.env with NODE_ENV=production, COOKIE_SECURE=true (over HTTPS),
#    your MongoDB Atlas MONGO_URI, and a strong JWT_SECRET, then start the server:
npm --prefix backend start
```
Express serves static assets from `frontend/dist` and falls back to `frontend/dist/index.html` for all non-API client routes.

---

## Running Tests & Quality Checks

### Backend Tests
```bash
npm --prefix backend test
```

### Frontend Lint & Unit Tests
```bash
npm --prefix frontend run lint
npm --prefix frontend test
```

### Frontend End-to-End Tests (Playwright)
```bash
npm --prefix frontend run test:e2e
```

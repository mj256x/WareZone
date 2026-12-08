# WareZone

**DEPI React.js Graduation Project** — A full-stack Manufacturing & Warehouse ERP web app that helps small and mid-sized factories manage products, stock across multiple warehouses, suppliers, purchase orders, bills of materials (BOMs), production orders, shop-floor work orders, quality checks, and reports in one place.

> **Project Documentation:**
> - 📄 [Project Documentation PDF](docs/WareZone_Documentation.pdf) — Project concept, problem statement, objectives, version comparison, workflow, roles, and core features.
> - 🔌 [API Integration Guide](API_INTEGRATION.md) — Simple guide to the APIs used, how the frontend connects to the backend, and how to call every endpoint.

---

## Old Version vs. New Version (`WareZone1`)

If you are coming from the earlier **Manufacturing-ERP** archive, here is what changed in **WareZone (`WareZone1`)**:

- **Rebranded to WareZone:** Updated UI branding (such as `frontend/src/layouts/AuthLayout.jsx`) and removed the outdated `docs/` folder (which still referenced an earlier PostgreSQL + TypeScript + Argon2id blueprint) and Arabic handoff file.
- **Standardized Runtime Stack:** Both backend and frontend run cleanly on **Node.js + Express 4 + Mongoose 9 (MongoDB)** and **React 19 + Vite 8 (JavaScript)**.
- **MongoDB Atlas Ready:** Switched `MONGO_URI` from a local MongoDB instance (`127.0.0.1:27017`) to cloud **MongoDB Atlas** (`WareZoneDB`).
- **Single-Origin Production Build:** `backend/app.js` now serves the built React app (`frontend/dist`) directly with `express.static` and a wildcard `app.get('*', ...)` fallback for React Router.
- **Safer Environment Config:** Uses a generated `JWT_SECRET`, `COOKIE_SECURE=true` for HTTPS cookies, and removes hardcoded `ADMIN_*` bootstrap credentials from `.env`.

> **Note on this Git branch:** This repository is being merged feature-by-feature on `main` (currently Auth, Users, Roles, Products, Suppliers, Warehouses, Settings, and Layouts). The full `WareZone1` release also includes `backend/routes/masterData.js` and the complete BOM, Inventory, Procurement, Production, Quality, and Reports modules described in the docs.

---

## Technologies Used

### Backend (`backend/`)
- **Runtime:** Node.js (`>= 20.19.0`)
- **Framework:** Express (`~4.16.1`, CommonJS)
- **Database & ODM:** MongoDB + Mongoose (`^9.12.1`)
- **Auth & Security:** Built-in Node `crypto.scrypt` password hashing, HMAC-SHA256 JWT access tokens + `HttpOnly` refresh cookies (`cookie-parser` `~1.4.4`, `cors` `^2.8.6`)
- **Utilities:** `dotenv` (`^18.0.10`), `morgan` (`~1.9.1`), `debug` (`~2.6.9`)
- **Testing:** Built-in Node test runner (`node --test`)

### Frontend (`frontend/`)
- **UI Library:** React (`19.3.1`) + React DOM (`19.3.1`)
- **Build Tool:** Vite (`8.3.7`) + `@vitejs/plugin-react` (`6.3.0`)
- **Routing:** React Router (`7.18.5`)
- **Server State & Caching:** TanStack React Query (`5.107.1`)
- **Client State:** Zustand (`5.1.0`)
- **Forms & Validation:** React Hook Form (`7.91.0`), Zod (`4.6.7`), `@hookform/resolvers` (`7.0.5`)
- **Testing & Linting:** Vitest (`5.1.0`), React Testing Library (`16.3.3`), Playwright (`1.63.0`), ESLint (`10.14.0`)

---

## Dependencies

### Backend (`backend/package.json`)
| Package | Version | Purpose |
|---|---|---|
| `express` | `~4.16.1` | REST API server and static SPA hosting |
| `mongoose` | `^9.12.1` | MongoDB schemas, queries, and models |
| `dotenv` | `^18.0.10` | Loads environment variables from `.env` |
| `cors` | `^2.8.6` | Cross-origin rules with `credentials: true` |
| `cookie-parser` | `~1.4.4` | Reads `erp_refresh` cookie for token refresh |
| `morgan` | `~1.9.1` | HTTP request logging |
| `debug` | `~2.6.9` | Debug logging helper |

### Frontend (`frontend/package.json`)
| Package | Version | Purpose |
|---|---|---|
| `react` / `react-dom` | `19.3.1` | UI rendering |
| `react-router` | `7.18.5` | Page routing and lazy-loaded routes |
| `@tanstack/react-query` | `5.107.1` | API data fetching, caching, and refetching |
| `zustand` | `5.1.0` | In-memory auth token, UI theme/locale, and toasts |
| `react-hook-form` | `7.91.0` | Form state management |
| `zod` + `@hookform/resolvers` | `4.6.7` / `7.0.5` | Client-side schema validation |

Dev dependencies include `vite`, `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `@playwright/test`, and `eslint`.

---

## Project Structure

```text
WareZone/
├── backend/
│   ├── app.js              # Express app setup, CORS, static SPA serving, error handler
│   ├── controllers/        # Route logic (auth, users, products, inventory, production, etc.)
│   ├── models/             # Mongoose schemas (User, Product, StockBalance, Bom, etc.)
│   ├── routes/             # Express routers mounted under /api/v1
│   ├── services/           # Inventory ledger, audit logging, sequence numbers
│   ├── utils/              # JWT helpers, scrypt passwords, RBAC permissions, bootstrap
│   └── tests/              # Backend unit tests (node --test)
├── frontend/
│   ├── src/
│   │   ├── app/            # App root, React Query / auth providers, router
│   │   ├── components/     # Reusable UI, form, and table components
│   │   ├── features/       # Feature modules (auth, products, inventory, bom, etc.)
│   │   ├── layouts/        # AuthLayout, DashboardLayout, sidebar navigation
│   │   ├── services/       # Centralized apiClient.js, authService.js, queryKeys.js
│   │   ├── stores/         # Zustand stores (authStore, uiStore, toastStore)
│   │   └── i18n.js         # English (LTR) & Arabic (RTL) translations
│   └── tests/              # Vitest unit tests & Playwright E2E tests
├── docs/
│   └── WareZone_Documentation.pdf
├── API_INTEGRATION.md
└── README.md
```

---

## Prerequisites

- **Node.js:** `>= 20.19.0` for backend, `>= 22.22.0` recommended for frontend (and npm)
- **MongoDB:** Either a **MongoDB Atlas** connection string or a local MongoDB server (`mongodb://127.0.0.1:27017/...`)
- **Git**

---

## How to Run the Project

### 1. Clone the repository
```bash
git clone <your-repo-url>
cd WareZone
```

### 2. Install dependencies
```bash
npm --prefix backend install
npm --prefix frontend install
```

### 3. Configure environment variables
Create `backend/.env` (never commit real passwords or secrets):
```env
NODE_ENV=development
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/WareZoneDB
CLIENT_ORIGIN=http://localhost:5173,http://127.0.0.1:5173
JWT_SECRET=<replace-with-a-long-random-secret>
COOKIE_SECURE=false

# Optional: creates the first ADMIN account on startup if it does not exist yet
ADMIN_NAME=System Administrator
ADMIN_EMAIL=admin@warezone.local
ADMIN_PASSWORD=<choose-a-strong-password>
```
> **Tip for HTTPS production:** Set `NODE_ENV=production`, `COOKIE_SECURE=true`, and point `MONGO_URI` to your MongoDB Atlas URI.

Create `frontend/.env`:
```env
# Leave as /api/v1 to use Vite's dev proxy or same-origin Express serving
VITE_API_BASE_URL=/api/v1
```

### 4. Start in Development Mode
Open two terminals:

**Terminal 1 — Start the backend API (`http://localhost:5000`):**
```bash
npm --prefix backend start
```

**Terminal 2 — Start the frontend dev server (`http://localhost:5173`):**
```bash
npm --prefix frontend run dev
```
Open `http://localhost:5173` in your browser. Vite automatically forwards `/api/*` requests to `http://localhost:5000` so cookies and login work on one origin.

### 5. Build and Run in Production Mode (Single Origin)
In `WareZone1`, Express serves the built React app directly from `frontend/dist`:
```bash
npm --prefix frontend run build
npm --prefix backend start
```
Then open `http://localhost:5000`.

### 6. Run Tests & Linting
```bash
# Backend unit tests
npm --prefix backend test

# Frontend unit/component tests
npm --prefix frontend test

# Frontend ESLint check
npm --prefix frontend run lint

# Frontend Playwright E2E tests (when full modules & running DB are configured)
npm --prefix frontend run test:e2e
```

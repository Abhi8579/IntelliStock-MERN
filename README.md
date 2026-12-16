# IntelliStock

Inventory, warehouse operations, purchasing, billing, and team management web app built on the MERN stack.

Tagline: *Manage Inventory. Empower Teams. Grow Business.*

## What it does

Instead of pushing every role into one shared dashboard, IntelliStock splits the UI into three separate portals talking to the same Express API and MongoDB Replica Set:

- **Admin (`/admin/login`)** — Manage warehouses, create Manager and Employee accounts, set Manager PO approval limits, track company-wide revenue/COGS/profit and expenses, handle approvals, and view activity logs.
- **Manager (`/manager/login`)** — Scoped to their assigned warehouse. Handle catalog, stock adjustments, purchase orders and receiving, POS sales billing and returns, Kanban tasks, leave requests, and inter-warehouse transfers.
- **Employee (`/employee/login`)** — Daily workstation for check-in/check-out, assigned tasks, barcode lookup, authorized stock entry/dispatch, physical counts, and damage reporting.

There is also a public landing page (`/`) with an interactive 3D warehouse view (React Three Fiber) and links to each portal.

## Tech stack

- **Frontend:** React 18, Vite, Tailwind CSS, React Router, Redux Toolkit, TanStack Query, Axios, Recharts, dnd-kit, jsbarcode, Framer Motion, Three.js / React Three Fiber
- **Backend:** Node.js, Express, Mongoose, Socket.IO, JWT (access + rotating refresh tokens in HTTP-only cookies), bcryptjs, Zod, Multer, Nodemailer, node-cron
- **Database:** MongoDB Replica Set (works with MongoDB Atlas, a local `mongod --replSet`, or the built-in `mongodb-memory-server` fallback for local dev)

## Prerequisites

- Node.js 20 or newer (tested with v22.23.2)
- npm 10+
- A MongoDB Replica Set URI (Atlas works out of the box), or leave `USE_IN_MEMORY_DB=true` in `backend/.env` for local testing without installing MongoDB.

## Local setup

1. Install dependencies (Tip: keep the folder outside OneDrive if `npm install` feels slow on Windows):

```bash
npm run install:all
```

Or install separately:

```bash
cd backend && npm install
cd ../frontend && npm install
```

2. Configure `backend/.env` (copy `.env.example` as a starting point):

```env
NODE_ENV=development
PORT=5000
CLIENT_URL=http://localhost:5173

# Local in-memory replica set with demo data
MONGODB_URI=memory
USE_IN_MEMORY_DB=true
AUTO_SEED_ON_MEMORY=true

# For MongoDB Atlas or local mongod replica set, swap to:
# MONGODB_URI=mongodb+srv://<user>:<pass>@cluster.mongodb.net/intellistock?retryWrites=true&w=majority
# USE_IN_MEMORY_DB=false

JWT_ACCESS_SECRET=change_this_to_a_long_random_string
JWT_REFRESH_SECRET=change_this_to_another_long_random_string
ENABLE_DEMO_SEED=true
```

If you run a local standalone `mongod`, start it as a replica set because stock and approval updates use MongoDB multi-document transactions:

```bash
mongod --replSet rs0 --port 27017 --dbpath /data/db
```

Then run once inside `mongosh`:

```js
rs.initiate({ _id: "rs0", members: [{ _id: 0, host: "127.0.0.1:27017" }] })
```

3. Start the backend and frontend in two terminals from the root folder:

```bash
npm run dev:backend
npm run dev:frontend
```

Backend runs on `http://localhost:5000` and frontend on `http://localhost:5173`.

## Registering your Admin (first-time setup)

When you connect a MongoDB database, head to `http://localhost:5173/register` (or click the registration link on `/admin/login`):

1. Fill in your name, email, and password to create your Admin account. This still works even if you attached an existing MongoDB database from earlier.
2. Once logged into `/admin/dashboard`, you will see a banner with a **"Lock This Account as Admin"** button (also available under **Settings**). Click it when you are done setting up Admin access.
3. After locking, `/register` stays closed (`403 SETUP_ALREADY_COMPLETED`) so outsiders cannot register as Admin. From there, create Warehouses, Managers, and Employees directly from the Admin sidebar.

If you prefer seeding from the terminal instead:
- `npm --prefix backend run seed:admin` creates only the initial Admin from `backend/.env`.
- `npm run seed` loads the full demo dataset when `ENABLE_DEMO_SEED=true`.

## Demo logins (local dev only)

When `USE_IN_MEMORY_DB=true` (or after running `npm run seed`):

- **Admin (`/admin/login`):** `admin@intellistock.demo` / `Admin@12345`
- **Manager (`/manager/login`):** `manager@intellistock.demo` / `Manager@12345`
- **Employee (`/employee/login`):** `employee@intellistock.demo` / `Employee@12345`

Do not leave `ENABLE_DEMO_SEED=true` on a production server.

## How inventory and permissions work

- **No negative stock:** `Available Stock = Physical Stock - Reserved Stock`. Sales reservations, fulfillments, purchase receipts, returns, and adjustments run inside `mongoose` sessions with atomic conditional checks. Duplicate PO receipt retries use `idempotencyKey` so stock only increases once.
- **Role and warehouse checks:** Backend middleware blocks Managers from hitting admin finance/audit routes, restricts Managers to their assigned warehouse(s), and locks Employees out of pricing, deletions, and approvals.
- **Approvals:** High-value POs, Manager-requested Employee accounts, and physical stock discrepancy adjustments go through `ApprovalRequest` with an atomic `operationExecuted` lock.

## Main API routes (`/api/v1`)

- `/auth`: `GET /setup-status`, `POST /register-admin`, `POST /lock-admin-setup`, `POST /login`, `POST /refresh`, `POST /logout`, `POST /forgot-password`, `POST /reset-password`, `GET /me`, `PATCH /profile`, `POST /change-password`
- `/users`: list/create/update staff, toggle active status, manage business objectives
- `/warehouses`: CRUD hubs and 5-stage transfers (`requested -> approved -> dispatched -> in_transit -> received`)
- `/products`: catalog CRUD, categories, brands, barcode lookup, CSV export/import
- `/inventory`: stock levels, movement ledger, expiry batches, reorder suggestions, adjust/damage/verify actions
- `/partners`: suppliers and customers
- `/purchases` & `/sales`: PO approval/receiving/payments, POS sales reservation/fulfillment/cancellation/returns
- `/finance`: dashboard KPIs, P&L summary (Admin), expenses, payments
- `/workforce`: Kanban tasks, attendance check-in/out, leave requests
- `/approvals`: approval queue and atomic approve/reject actions
- `/comm`: conversations/messages, announcements, notifications, activity logs, settings, global search

## Folder layout

```text
IntelliStock/
├── backend/
│   ├── src/
│   │   ├── config/        # env & MongoDB replica set connection
│   │   ├── controllers/   # REST handlers by domain
│   │   ├── jobs/          # hourly overdue task & batch expiry checks
│   │   ├── middleware/    # auth, role/warehouse checks, rate limits, multer, errors
│   │   ├── models/        # 29 Mongoose schemas
│   │   ├── routes/        # /api/v1 Express routers
│   │   ├── seeders/       # seedData, seed, seedAdmin
│   │   ├── services/      # inventory transactions, audit logs, email, uploads
│   │   ├── sockets/       # Socket.IO handlers
│   │   ├── utils/         # response helpers, ID/SKU/barcode generators
│   │   └── validators/    # Zod request schemas
│   └── tests/             # Vitest + Supertest API suite
├── frontend/
│   ├── src/
│   │   ├── components/    # 3D scene, barcodes, command palette, shared UI
│   │   ├── contexts/      # SocketContext
│   │   ├── features/      # inventory, orders, partners, workforce, approvals, comms, profile
│   │   ├── layouts/       # Public, Admin, Manager, Employee layouts
│   │   ├── pages/         # landing, portal logins/register, portal dashboards
│   │   ├── routes/        # ProtectedRoute
│   │   ├── services/      # Axios client with cookie/token refresh
│   │   └── store/         # Redux slices
│   └── tests/             # Vitest + React Testing Library suite
├── .env.example
├── package.json
└── README.md
```

## Running tests

```bash
npm run test:backend
npm run test:frontend
npm run build:frontend
```

Backend tests spin up `MongoMemoryReplSet` and run full Supertest workflows (auth, RBAC, concurrent stock reservation race tests, PO receiving idempotency, transfers, finance math, and admin registration locking). Frontend tests verify portal login/register rendering and INR formatting.

## Deploying to production

- **Database:** MongoDB Atlas (replica set enabled by default).
- **Backend:** Deploy `backend/` on a persistent Node host (Render, Railway, Fly.io, VPS) so Socket.IO WebSockets stay connected. Set `NODE_ENV=production`, `USE_IN_MEMORY_DB=false`, `ENABLE_DEMO_SEED=false`, `COOKIE_SECURE=true`, `COOKIE_SAME_SITE=none`, `CLIENT_URL`, and your Cloudinary/SMTP keys. Run `npm --prefix backend run seed:admin` or initialize via `/register` and lock it immediately.
- **Frontend:** Deploy `frontend/` to Vercel (`npm run build`, output `dist`) and point API/Socket URLs to the backend host.

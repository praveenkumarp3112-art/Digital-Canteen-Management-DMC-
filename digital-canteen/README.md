# CampusBite — Digital Canteen Management System

A full-stack college canteen ordering and management web application built as a student project.

- **Frontend:** React 18 (Vite) + Tailwind CSS + React Router + Recharts + Lucide Icons
- **Backend:** Node.js + Express + Zod Validation + Helmet + Rate Limiting
- **Database:** MySQL 8.0+ (`mysql2/promise` with transactions & row-level locking)
- **Auth:** JWT authentication with `bcryptjs` password hashing and strict Role-Based Access Control (RBAC)
- **Currency:** Indian Rupees (₹)

---

## Features by Role

### 1. Student
- Self-register and log in securely (bcrypt + JWT)
- Browse menu by category, live search, Veg-only filter, and real-time stock indicators
- Persistent mobile-first cart with quantity checks against available stock
- Simulated checkout payment (**UPI**, **Card**, or **Cash at Counter** — no real gateway; full card numbers & CVV are never sent to the server)
- Receive a unique daily sequential **token number** (e.g., `T-005`)
- Track order progress live (`Placed → Preparing → Ready → Collected`, auto-refreshes every 5s)
- View past order history and payment receipts

### 2. Kitchen Staff
- Live auto-refreshing order queue grouped by status (`Active`, `Placed`, `Preparing`, `Ready`, `Collected Today`)
- Highlighted cooking notes and `CASH DUE` badges
- One-tap forward-only status progression (`Placed → Preparing → Ready → Collected`)
- Marking a `CASH` order as `Collected` automatically settles its payment as `PAID`

### 3. Admin
- Dashboard with daily sales KPIs (₹), order counts, 7-day revenue bar chart, payment method breakdown, top-selling items (`Today` / `7d` / `30d`), and low-stock alerts with `+10` quick restock
- Menu & category management: add/edit items, update ₹ prices, toggle availability, restock (`add` or `set`), safe delete
- Staff account management: create `KITCHEN` / `ADMIN` accounts, edit details, reset passwords, activate/deactivate accounts

---

## Demo Logins

Run `npm run seed` inside `server/` to insert these accounts with real `bcrypt` password hashes plus sample menu items and historical orders:

| Role | Email | Password |
|---|---|---|
| **Admin** | `admin@canteen.edu` | `Admin@123` |
| **Kitchen Staff** | `kitchen@canteen.edu` | `Kitchen@123` |
| **Student** | `student@canteen.edu` | `Student@123` |

*(Additional seeded accounts: `priya.kitchen@canteen.edu` / `Kitchen@123` and `ananya@canteen.edu` / `Student@123`.)*

---

## Folder Structure

```text
digital-canteen/
├── .env.example                 # Overview of backend & frontend env vars
├── README.md                    # Setup, demo logins, API docs
├── docs/
│   └── diagrams.md              # ER, Use Case, DFD (L0 & L1), and Sequence diagrams (Mermaid)
├── database/
│   ├── schema.sql               # MySQL 8.0+ schema with FKs, CHECK constraints & indexes
│   └── seed.sql                 # Sample categories & 20 menu items in ₹
├── server/
│   ├── .env.example
│   ├── package.json
│   ├── tests/smoke.test.js      # Automated API, RBAC, stock & pricing test suite
│   └── src/
│       ├── app.js               # Express app, middleware & route mounting
│       ├── index.js             # Bootstrap & graceful shutdown
│       ├── config/              # env.js, db.js (pool + transaction helper)
│       ├── middleware/          # auth.js (JWT + RBAC), validate.js (Zod), errorHandler.js
│       ├── utils/               # ApiError.js, asyncHandler.js, orderStatus.js
│       ├── controllers/         # auth, menu, orders, admin, adminAnalytics
│       ├── routes/              # auth, menu, orders, admin
│       └── scripts/seed.js      # Idempotent DB seeder with real bcrypt hashes
└── client/
    ├── .env.example
    ├── package.json
    ├── vite.config.js           # Proxies /api -> http://localhost:5000
    ├── tailwind.config.js
    └── src/
        ├── App.jsx              # Routes & role-based guards
        ├── api/client.js        # Fetch wrapper with JWT header & error handling
        ├── context/             # AuthContext, CartContext, ToastContext
        ├── components/          # layout/ (Navbar, ProtectedRoute), common/ (Badges, Modal, Stepper)
        ├── pages/               # auth/, student/, kitchen/, admin/
        └── utils/format.js      # ₹ INR currency & date/time helpers
```

---

## Setup Instructions

### Prerequisites
- **Node.js** v20+ LTS and **npm**
- **MySQL** 8.0+ running locally

### 1. Create the Database Schema
```bash
mysql -u root -p < database/schema.sql
```
*(Optional — `server/src/scripts/seed.js` also inserts the categories and 20 menu items automatically:)*
```bash
mysql -u root -p < database/seed.sql
```

### 2. Configure & Start the Backend (`server/`)
```bash
cd server
cp .env.example .env
# Edit server/.env with your MySQL password and a strong JWT_SECRET
npm install
npm run seed          # Creates bcrypt-hashed demo accounts, menu & sample orders
npm run dev           # Starts API at http://localhost:5000
```

Verify the server is healthy:
```bash
curl http://localhost:5000/api/health
```

### 3. Configure & Start the Frontend (`client/`)
Open a second terminal:
```bash
cd client
cp .env.example .env
npm install
npm run dev           # Starts Vite app at http://localhost:5173
```

Visit **http://localhost:5173** in your browser and use the **Quick Fill Demo Logins** on the sign-in page to explore all three roles!

### 4. Run Automated API Smoke Tests
With the backend running against a seeded MySQL database:
```bash
cd server
npm run test:api
```
This tests health check, all 3 demo logins, `401`/`403` RBAC guards, out-of-stock `409` rejection, server-side price integrity against tampered payloads, atomic stock decrement, strict status transition rules, and admin analytics.

### 5. Build Frontend for Production
```bash
cd client
npm run build
```

---

## Key Architecture & Security Rules

1. **Server-side pricing:** The backend ignores any prices or totals submitted by the client and recomputes `unitPrice`, `lineTotal`, `subtotal`, `taxAmount`, and `totalAmount` from `menu_items`.
2. **Atomic stock decrement & deadlock prevention:** Order placement locks requested `menu_items` rows in sorted ID order using `SELECT ... FOR UPDATE` inside a MySQL transaction. Out-of-stock or insufficient-stock items roll back with a clear `409 Conflict` message.
3. **Collision-free token numbers:** `daily_token_counters` generates sequential per-day tokens (`T-001`, `T-002`, …) safely under concurrency.
4. **Role-based access control (RBAC):** Every protected route verifies the JWT **and** checks `users.is_active` in MySQL so deactivated staff lose access immediately. `/api/admin/**` enforces `ADMIN` at the router level.
5. **Safe historical reporting:** `order_items` snapshots `item_name_snapshot` and `unit_price_snapshot`, so future price changes never distort past receipts or revenue analytics.
6. **Input validation:** Every write endpoint validates payloads with **Zod** and returns structured field-level error messages.
7. **Simulated payments only:** `CARD` checkout only sends the last 4 digits (`cardLast4`) to the server — full card numbers and CVV are never transmitted or stored.

---

## API Overview

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/health` | Public | API & database health check |
| `POST` | `/api/auth/register` | Public | Register a new `STUDENT` account |
| `POST` | `/api/auth/login` | Public | Authenticate & receive JWT |
| `GET` | `/api/auth/me` | Authenticated | Get current user profile |
| `GET` | `/api/categories` | Public | Active menu categories |
| `GET` | `/api/menu` | Public | Browse/search/filter menu (`category`, `search`, `vegOnly`, `inStockOnly`) |
| `POST` | `/api/orders` | `STUDENT` | Place order, decrement stock, simulate payment, issue token |
| `GET` | `/api/orders/my` | `STUDENT` | Student order history |
| `GET` | `/api/orders/queue` | `KITCHEN`, `ADMIN` | Live order queue & status counts |
| `GET` | `/api/orders/:id` | Owner / `KITCHEN` / `ADMIN` | Single order tracking & receipt |
| `PATCH` | `/api/orders/:id/status` | `KITCHEN`, `ADMIN` | Advance status (`PLACED → PREPARING → READY → COLLECTED`) |
| `GET/POST/PATCH` | `/api/admin/categories` | `ADMIN` | Manage categories |
| `GET/POST/PATCH/DELETE` | `/api/admin/menu` | `ADMIN` | Manage menu items, prices & availability |
| `PATCH` | `/api/admin/menu/:id/stock` | `ADMIN` | Set or add stock quantity |
| `GET/POST/PATCH` | `/api/admin/staff` | `ADMIN` | Manage `KITCHEN` & `ADMIN` accounts |
| `GET` | `/api/admin/dashboard/summary` | `ADMIN` | Daily KPIs, payment split & 7-day trend |
| `GET` | `/api/admin/dashboard/top-items` | `ADMIN` | Best-selling items (`days`, `limit`) |
| `GET` | `/api/admin/dashboard/low-stock` | `ADMIN` | Items at or below low-stock threshold |

---

## System Diagrams (Mermaid)

All system diagrams — **ER Diagram**, **Use Case Diagram**, **Data Flow Diagrams (Level 0 & Level 1)**, and **Order Lifecycle Sequence Diagram** — are maintained in [docs/diagrams.md](docs/diagrams.md).

---

## Troubleshooting

- **`ER_ACCESS_DENIED_ERROR`:** Double-check `DB_USER` and `DB_PASSWORD` in `server/.env`.
- **`ECONNREFUSED 127.0.0.1:3306`:** Make sure the MySQL service is running.
- **`Cannot delete this record`:** Menu items that appear in past orders are protected by foreign keys to preserve order history — mark them **Hidden / Unavailable** instead.
- **CORS error in browser:** Ensure `CLIENT_URL` in `server/.env` matches the Vite dev server origin (`http://localhost:5173`).
- **Port already in use:** Change `PORT` in `server/.env` and update the proxy target in `client/vite.config.js` (and `VITE_API_URL` in `client/.env`).

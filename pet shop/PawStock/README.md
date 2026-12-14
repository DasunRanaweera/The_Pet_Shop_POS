# PawStock — Pet Shop Management, POS, Inventory & Business System

PawStock is a full-stack MERN (MongoDB, Express.js, React.js, Node.js) retail management platform tailored for Sri Lankan pet food, nutrition, grooming, and accessories retail businesses (`LKR` currency, `Asia/Colombo` timezone).

## Current Status: Phase 1 (Project Foundation) Complete

### Implemented in Phase 1
- **Backend Architecture:** Express.js REST API (`/api/v1/*`), Mongoose ODM with 26+ domain schemas, Helmet, CORS, rate limiting, Zod request validation, centralized error handling, Socket.IO initialization, and `AuditLog` tracking.
- **Authentication & RBAC:** JWT access + rotating refresh tokens, bcrypt password hashing, forgot/reset password flow, and 7 role levels (`super_admin`, `admin`, `cashier`, `stock_manager`, `purchase_manager`, `accountant`, `delivery_officer`).
- **Frontend UI/UX:** React 18 + Vite + Tailwind CSS + shadcn/ui theme (Deep Forest Green, Light Sage, Warm Cream, Soft Orange), Redux Toolkit state management, Axios token-refresh client, `AdminLayout`, `AuthLayout`, `POSLayout`, `CustomerLayout`, real-data Dashboard with Recharts & date filters, Employees & Access Control, and Business Settings.

---

## Project Structure

```text
PawStock/
├── backend/       # Express REST API, Mongoose models, services, middleware, tests, seed
├── frontend/      # React + Vite + Tailwind + shadcn/ui + Redux Toolkit
├── docs/          # Database design, API docs, workflows, development progress
└── README.md
```

---

## Environment Variables

Copy `.env.example` to `.env` in both `backend/` and `frontend/`:

### Backend (`backend/.env`)
- `MONGODB_URI`: MongoDB Atlas or local replica set URI (`mongodb://127.0.0.1:27017/pawstock?replicaSet=rs0`)
- `USE_IN_MEMORY_DB`: Set `true` for zero-setup local dev when `mongod` is not installed (uses `mongodb-memory-server` replica set)
- `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET`: Strong random secrets
- `FRONTEND_URL`: `http://localhost:5173`
- `CLOUDINARY_*`, `SMTP_*`, `PAYHERE_*`: Optional credentials for image uploads, emails, and PayHere sandbox/live payments

### Frontend (`frontend/.env`)
- `VITE_API_BASE_URL=http://localhost:5000/api/v1`
- `VITE_SOCKET_URL=http://localhost:5000`

---

## Running Locally

### 1. Start Backend
```bash
cd PawStock/backend
npm install
# Optional if using persistent MongoDB:
npm run seed
npm run dev
```

### 2. Start Frontend
```bash
cd PawStock/frontend
npm install
npm run dev
```

Frontend runs at `http://localhost:5173` and Backend API runs at `http://localhost:5000/api/v1`.

---

## Development-Only Seed Credentials
> **Security Notice:** These credentials are for local development only. Change passwords immediately before any staging or production deployment.

Default development password (configurable via `SEED_DEV_PASSWORD`): `PawStock@Dev2026!`
- **Owner / Super Admin:** `owner@pawstock.lk`
- **Administrator:** `admin@pawstock.lk`
- **Cashier:** `cashier@pawstock.lk`
- **Stock Manager:** `stock@pawstock.lk`

---

## Running Tests

### Backend (Jest + Supertest)
```bash
cd PawStock/backend
npm test
```

### Frontend (Vitest + React Testing Library & Vite Build)
```bash
cd PawStock/frontend
npm test
npm run build
```

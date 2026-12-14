# PawStock API Documentation (v1)

Base URL: `/api/v1`

## Response Format
- **Success:** `{ "success": true, "message": "...", "data": ..., "meta": { ... } }`
- **Error:** `{ "success": false, "message": "...", "errors": [] }`

## Phase 1 Implemented Endpoints

### System
- `GET /api/v1/health` — Returns service health, database connection status, timezone, and currency.

### Authentication (`/api/v1/auth`)
- `POST /api/v1/auth/login` — Authenticate with email & password; returns user, permissions, `accessToken`, and `refreshToken`.
- `POST /api/v1/auth/refresh` — Rotate refresh token and issue a new access token.
- `POST /api/v1/auth/logout` — Revoke current refresh token and clear cookie (Protected).
- `GET /api/v1/auth/me` — Get current user profile, permissions, and business settings (Protected).
- `POST /api/v1/auth/forgot-password` — Trigger password reset token email.
- `POST /api/v1/auth/reset-password` — Reset password using email reset token.
- `POST /api/v1/auth/change-password` — Change current user password (Protected).

### Users, Employees & Settings (`/api/v1/users`)
- `GET /api/v1/users` — Paginated employee/user list with search & role filter (`employees:manage`).
- `POST /api/v1/users` — Create new user & linked employee (`employees:manage`).
- `GET /api/v1/users/:id` — Get employee details and login history (`employees:manage`).
- `PUT /api/v1/users/:id` — Update role, permissions, salary, or active status (`employees:manage`).
- `GET /api/v1/users/settings` — Retrieve business settings (Protected).
- `PUT /api/v1/users/settings` — Update shop settings (`settings:manage`).
- `GET /api/v1/users/audit-logs` — Paginated audit logs (`super_admin` only).

### Reports & Dashboard (`/api/v1/reports`)
- `GET /api/v1/reports/dashboard?range=today|yesterday|last7days|last30days|thisMonth|custom` — Real-time MongoDB aggregations for KPIs, daily revenue/cost chart, category chart, low-stock alerts, and near-expiry batches (`dashboard:view`).

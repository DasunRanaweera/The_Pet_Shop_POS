# PawStock System Workflows

## Core Business Lifecycle
`Product Registration -> Supplier Management -> Purchase Orders -> Goods Receiving (GRN) -> Inventory Batches (FEFO/FIFO) -> Barcode Management -> POS Sales -> Payments & Invoicing -> Financial Management -> Reports`

## Authentication & RBAC Flow
1. Staff member signs in via `POST /api/v1/auth/login`.
2. Backend verifies bcrypt hash and `isActive` flag, logs `USER_LOGIN` in `AuditLog`, issues short-lived JWT access token (`15m`) and rotating refresh token (`7d`, stored hashed).
3. Frontend attaches Bearer access token on every request and transparently refreshes expired access tokens via `POST /api/v1/auth/refresh`.
4. Every protected backend endpoint enforces `protect` + `authorizePermissions(...)` or `authorizeRoles(...)`.

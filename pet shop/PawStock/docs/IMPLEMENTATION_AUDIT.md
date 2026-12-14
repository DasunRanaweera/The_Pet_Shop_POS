# PawStock Implementation Audit (Phase 1 → Phase 2–8)

**Audit Date:** 2026-12-04  
**Scope:** Complete inspection of Phase 1 foundation (`backend/`, `frontend/`, `docs/`) prior to implementing Phases 2–8.

---

## 1. Already Implemented (Reuse Intact)

### Backend Foundation
- **Server & App Shell:** `backend/server.js` (HTTP + Socket.IO + dev in-memory DB auto-seed), `backend/app.js` (Helmet, CORS, compression, cookie-parser, Morgan, health check `/api/v1/health`, centralized `notFoundHandler` & `errorHandler`).
- **Configuration:** `backend/config/db.js` (Mongoose + `MongoMemoryReplSet` option), `backend/config/cloudinary.js` (`cloudinary`, `isCloudinaryConfigured`), `backend/config/payment.js` (`paymentConfig`, `isPayHereConfigured`).
- **Security & Middleware:** `authMiddleware.js` (`protect`), `roleMiddleware.js` (`authorizeRoles`, `authorizePermissions`), `validateMiddleware.js` (`validate` with Zod), `uploadMiddleware.js` (Multer memory storage, 5MB limit, JPEG/PNG/WebP filter), `errorMiddleware.js`.
- **Utilities & Core Services:** `utils/constants.js` (7 `ROLES`, `PERMISSIONS`, `ROLE_PERMISSIONS`, `toMinorUnits`, `fromMinorUnits`), `utils/ApiError.js`, `utils/apiResponse.js` (`sendSuccess`, `sendError`), `utils/asyncHandler.js`, `utils/jwt.js`, `utils/email.js`, `services/auditService.js`, `services/dashboardService.js`.
- **Phase 1 Controllers & Routes:** `authController.js` + `authRoutes.js` (`/login`, `/refresh`, `/logout`, `/me`, `/forgot-password`, `/reset-password`, `/change-password`), `userController.js` + `userRoutes.js` (employee CRUD, `/settings`, `/audit-logs`), `reportController.js` + `reportRoutes.js` (`/dashboard`).
- **27 Mongoose Models:** All core models (`User`, `Employee`, `Location`, `Category`, `Brand`, `Product`, `ProductVariant`, `InventoryBatch`, `StockMovement`, `StockCount`, `Supplier`, `PurchaseOrder`, `GoodsReceivedNote`, `SupplierInvoice`, `Customer`, `Sale`, `Payment`, `Invoice`, `Expense`, `Return`, `Refund`, `Offer`, `LoyaltyTransaction`, `Notification`, `CashierShift`, `AuditLog`, `BusinessSetting`) are present with `*Minor` integer currency conventions and `cachedStockQty` read cache.
- **Seed & Tests:** `scripts/seed.js` and `tests/auth.test.js` (7/7 Jest + Supertest passing).

### Frontend Foundation
- **Tooling & Styling:** React 18, Vite (`vite.config.js` with `/api` proxy and Vitest setup), Tailwind CSS (`tailwind.config.js`), `src/styles/index.css` (`#1B4332` deep forest green, sage secondary, warm cream background, soft orange accent).
- **State & Networking:** `src/app/store.js`, `src/features/auth/authSlice.js`, `src/services/api.js` (Bearer injection + refresh token queue), `src/services/endpoints.js`, `src/utils/format.js` (`formatLKR`, `formatDateTime`, `formatDate`, `ROLE_LABELS`).
- **Layouts & Reusable UI:** `AdminLayout.jsx`, `AuthLayout.jsx`, `POSLayout.jsx`, `CustomerLayout.jsx`, `src/components/ui/*` (`button`, `card`, `input`, `label`, `badge`, `skeleton`, `dialog`), `src/components/common/*` (`StatCard`, `PageHeader`, `ErrorBanner`, `EmptyState`, `ModuleWorkspacePage`).
- **Phase 1 Pages:** `LoginPage.jsx`, `ForgotPasswordPage.jsx`, `ResetPasswordPage.jsx`, `DashboardPage.jsx`, `EmployeesPage.jsx`, `SettingsPage.jsx`.

---

## 2. Schema Extensions & Adjustments Required

1. **`Product.js`:**
   - Extend `petType` enum to support `'Dogs'`, `'Cats'`, `'Birds'`, `'Fish'`, `'Rabbits'`, `'Other Pets'` alongside existing singular values (`'Dog'`, `'Cat'`, `'Bird'`, `'Fish'`, `'Small Pet'`, `'Reptile'`, `'All Pets'`) for full backward compatibility with seeded data.
   - Add optional `additionalInfo` string/metadata field.
2. **`Brand.js`:**
   - Add `logoUrl` and `logoPublicId` fields for brand logo uploads via Cloudinary.
3. **`ProductVariant.js`:**
   - Ensure `barcode` is always stored as `undefined` (unset) rather than `""` when omitted so MongoDB's sparse unique index never collides on empty strings.
4. **`Supplier.js` (Phase 3):**
   - Add `companyName`, `businessRegNo`, `creditLimitMinor`, `openingBalanceMinor`.
5. **`GoodsReceivedNote.js` (Phase 3):**
   - Add `supplierInvoiceNumber` and `supplierInvoiceId` references.
6. **`Sale.js` & `Payment.js` (Phase 4–5):**
   - Add `paymentStatus`, `balanceDueMinor`, `paymentMethodSummary`, `offerId`, `loyaltyPointsEarned`, `loyaltyPointsRedeemed` on `Sale` cleanly.
   - Add `FinancialTransaction` ledger model (Phase 5) with unique source reference key to prevent double-counting revenue/expenses.
7. **Online Storefront & Delivery (Phase 7):**
   - Add `OnlineOrder`, `InventoryReservation`, and `Delivery` models integrated with `InventoryBatch` and `Sale`.

---

## 3. Missing Components by Phase

- **Phase 2 (Product & Barcode):** Controllers, services, validators, routes, and frontend pages for Categories, Brands, Products, Product Variants, Cloudinary product/brand image upload, JsBarcode label generator & multi-label print sheet, ZXing camera scanner + USB wedge lookup (`/api/v1/products/barcode/:barcode`, `/api/v1/barcodes/*`).
- **Phase 3 (Inventory & Purchasing):** `inventoryService.js` (FEFO/FIFO atomic allocation, GRN confirmation, adjustments, write-offs, stock counts), `purchaseService.js`, Suppliers CRUD + statements, PO lifecycle (`draft -> submitted -> approved -> receiving -> cancelled`), GRN confirmation creating batches + movements, Supplier Invoices & Payments, and all corresponding frontend screens.
- **Phase 4 (POS, Sales, Shifts, Returns):** Atomic transactional POS checkout (`posController` + `salesService`), hold/resume sales, cashier shifts (open/paid-in/paid-out/close reconciliation), A4 jsPDF invoice + 80mm thermal receipt layout, sales history, returns inspection & refunds.
- **Phase 5 (Financial Management):** `financeService.js`, Expense CRUD + receipt upload + reversal, COGS & P&L reconciliation, Supplier payables & Customer receivables screens.
- **Phase 6 (Reports & Notifications):** Full 24 report endpoints + ExcelJS + jsPDF exports, Socket.IO real-time notification persistence, `node-cron` deduplicated scheduled alerts, Nodemailer alerts.
- **Phase 7 (Loyalty, Offers, Online Store, PayHere, Delivery):** Customer loyalty redemption/reversal, Offer validation engine, public Customer Storefront (`CustomerLayout`), stock reservations with expiry release job, PayHere sandbox hash generation + server callback verification, Delivery Officer workflow.
- **Phase 8 (Testing, Security & Deployment):** Expanded Jest/Vitest suites, Playwright E2E workflows 1–5, Render/Vercel/Atlas deployment configs & docs.

---

## 4. Technical & Architectural Notes

- **Package Check:** `exceljs` is needed for Phase 6 backend Excel exports and will be installed when starting Phase 6 (or upfront). `recharts`, `jsbarcode`, `@zxing/browser`, `@zxing/library`, `jspdf`, `jspdf-autotable`, `zod`, `multer`, `cloudinary`, `socket.io`, `node-cron`, `nodemailer` are already installed.
- **DataTable & Reusable UI:** Need shared `DataTable`, `ConfirmDialog`, `Toast`/feedback banner, `BarcodeDisplay`, and `BarcodeScannerModal` components in `frontend/src/components/` so Phases 2–7 remain DRY and consistent.
- **Backward Compatibility:** All Phase 1 auth, RBAC, dashboard, employee, and settings endpoints and tests remain untouched and must pass after every phase.

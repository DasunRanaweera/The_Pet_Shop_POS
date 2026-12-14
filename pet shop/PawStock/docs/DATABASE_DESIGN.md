# PawStock Database Design

## Architecture Overview
- **Engine:** MongoDB (Mongoose ODM)
- **Monetary Precision:** All currency amounts are stored in integer minor units (`*Minor`, i.e., LKR cents = `Math.round(amount * 100)`) to eliminate floating-point arithmetic inaccuracies.
- **Inventory Integrity:** `ProductVariant.cachedStockQty` is a read-optimized cache synchronized exclusively by inventory transactions (`InventoryBatch` + immutable `StockMovement` ledger). Direct manual edits to stock quantities are disallowed.
- **Multi-Branch Readiness:** `Location` references exist on `InventoryBatch`, `StockMovement`, `PurchaseOrder`, `GoodsReceivedNote`, `Sale`, `Expense`, `CashierShift`, and `User.defaultLocationId`.

## Collections
1. `users` — Authentication credentials (bcrypt hashed), role, custom permissions, hashed refresh tokens, reset token hash, login history.
2. `employees` — Staff HR records linked 1:1 with `users`.
3. `locations` — Shop branches and warehouses (`CMB-01` default).
4. `categories` / `brands` — Product taxonomy.
5. `products` / `productvariants` — Parent product + multi-size/weight variants with unique `sku` and sparse unique `barcode`.
6. `inventorybatches` — Lot/batch records with cost price, manufacturing date, expiry date, and `remainingQty` for FEFO/FIFO allocation.
7. `stockmovements` — Immutable audit ledger of every inventory delta.
8. `stockcounts` — Physical stock verification sheets.
9. `suppliers` / `purchaseorders` / `goodsreceivednotes` / `supplierinvoices` — Procurement & accounts payable lifecycle.
10. `customers` / `loyaltytransactions` — Retail & walk-in customers with tier and loyalty points.
11. `sales` / `payments` / `invoices` — POS & online sales with batch allocations, idempotency keys, and immutable invoice snapshots.
12. `expenses` — Operating expenses (rent, utilities, salaries, etc.).
13. `returns` / `refunds` — Customer return inspection and refund processing.
14. `offers` — Server-validated promotions and discount rules.
15. `notifications` — Deduplicated in-app alerts targeted by role or user.
16. `cashiershifts` — Shift cash drawer reconciliation.
17. `auditlogs` — Security and critical state-change trail.
18. `businesssettings` — Configurable shop metadata, currency (`LKR`), timezone (`Asia/Colombo`), tax rate, and expiry alert windows (`30, 60, 90` days).

## Local Replica Set Setup (for MongoDB Transactions)
MongoDB multi-document transactions require a replica set.
- **MongoDB Atlas:** Replica set is enabled by default.
- **Local MongoDB:** Start `mongod --replSet rs0` and run `rs.initiate()` in `mongosh`, or set `USE_IN_MEMORY_DB=true` in `backend/.env` during Phase 1 local development.

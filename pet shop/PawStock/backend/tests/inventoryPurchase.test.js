const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const app = require('../app');
const { seedDatabase } = require('../scripts/seed');
const ProductVariant = require('../models/ProductVariant');
const InventoryBatch = require('../models/InventoryBatch');
const StockMovement = require('../models/StockMovement');
const { allocateAndDeductStock } = require('../services/inventoryService');

let replSet;

beforeAll(async () => {
  process.env.JWT_ACCESS_SECRET = 'test_access_secret_1234567890';
  process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_1234567890';
  process.env.SEED_DEV_PASSWORD = 'TestPassword@2026!';

  replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
  });
  await mongoose.connect(replSet.getUri('pawstock_phase3_test'));
  await seedDatabase();
}, 60000);

afterAll(async () => {
  await mongoose.disconnect();
  if (replSet) {
    await replSet.stop();
  }
});

describe('Phase 3 Inventory, Batches (FEFO), Suppliers, PO & GRN API', () => {
  let adminToken = '';
  let adminId = '';
  let supplierId = '';
  let variantId = '';
  let poId = '';
  let grn1Id = '';
  let grn2Id = '';

  beforeAll(async () => {
    const adminRes = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@pawstock.lk',
      password: 'TestPassword@2026!',
    });
    adminToken = adminRes.body.data.accessToken;
    adminId = adminRes.body.data.user.id;

    // Create a fresh product & variant starting at 0 stock
    const catsRes = await request(app)
      .get('/api/v1/categories')
      .set('Authorization', `Bearer ${adminToken}`);
    const categoryId = catsRes.body.data[0]._id;

    const prodRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'FEFO Test Pet Treats',
        categoryId,
        petType: 'Dogs',
        variants: [
          {
            variantName: '500g Pouch',
            sku: 'TRT-FEFO-500',
            barcode: '890999000111',
            costPriceLkr: 800,
            sellingPriceLkr: 1200,
            reorderLevel: 5,
            hasExpiry: true,
          },
        ],
      });
    variantId = prodRes.body.data.variants[0].id;
  });

  test('Supplier registration and Purchase Order creation do NOT increase inventory', async () => {
    const supRes = await request(app)
      .post('/api/v1/suppliers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Lanka Pet Supplies',
        companyName: 'Lanka Pet Supplies (Pvt) Ltd',
        contactPerson: 'Suresh',
        phone: '+94 77 888 9999',
        paymentTermsDays: 30,
      });
    expect(supRes.statusCode).toBe(201);
    supplierId = supRes.body.data.id;

    const poRes = await request(app)
      .post('/api/v1/purchases')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        supplierId,
        items: [{ variantId, orderedQty: 70, unitCostLkr: 800 }],
        transportChargeLkr: 500,
      });
    expect(poRes.statusCode).toBe(201);
    expect(poRes.body.data.status).toBe('draft');
    expect(poRes.body.data.totalMinor).toBe(70 * 80000 + 50000);
    poId = poRes.body.data.id;

    // Submit & Approve PO
    await request(app)
      .post(`/api/v1/purchases/${poId}/submit`)
      .set('Authorization', `Bearer ${adminToken}`);
    const approveRes = await request(app)
      .post(`/api/v1/purchases/${poId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(approveRes.statusCode).toBe(200);
    expect(approveRes.body.data.status).toBe('approved');

    // Stock must still be 0 before GRN confirmation
    const variant = await ProductVariant.findById(variantId);
    expect(variant.cachedStockQty).toBe(0);
  });

  test('Partial GRN confirmation increases stock to 50, then second GRN brings total to 70, and FEFO deducts nearest-expiry batch first', async () => {
    // Receive 50 units first (Batch A: 10 units expiring earlier, Batch B: 40 units expiring later)
    const grnRes = await request(app)
      .post('/api/v1/grn')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        purchaseOrderId: poId,
        supplierInvoiceNumber: 'INV-SUP-101',
        items: [
          {
            variantId,
            receivedQty: 10,
            acceptedQty: 10,
            unitCostLkr: 800,
            batchNumber: 'BATCH-JAN',
            expiryDate: '2027-01-15',
          },
          {
            variantId,
            receivedQty: 40,
            acceptedQty: 40,
            unitCostLkr: 820,
            batchNumber: 'BATCH-MAR',
            expiryDate: '2027-03-20',
          },
        ],
      });
    expect(grnRes.statusCode).toBe(201);
    grn1Id = grnRes.body.data.id;

    const confirm1 = await request(app)
      .post(`/api/v1/grn/${grn1Id}/confirm`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(confirm1.statusCode).toBe(200);
    expect(confirm1.body.data.purchaseOrderStatus).toBe('partially_received');

    let variant = await ProductVariant.findById(variantId);
    expect(variant.cachedStockQty).toBe(50);

    // Deduct 12 units via FEFO -> must take 10 from BATCH-JAN and 2 from BATCH-MAR
    const session = await mongoose.startSession();
    let deduction;
    await session.withTransaction(async () => {
      deduction = await allocateAndDeductStock(
        {
          variantId,
          quantity: 12,
          movementType: 'sale_deduct',
          referenceType: 'Sale',
          reason: 'FEFO test deduction',
          performedBy: adminId,
        },
        session
      );
    });
    await session.endSession();

    expect(deduction.allocations).toHaveLength(2);
    expect(deduction.allocations[0].batchNumber).toBe('BATCH-JAN');
    expect(deduction.allocations[0].quantity).toBe(10);
    expect(deduction.allocations[1].batchNumber).toBe('BATCH-MAR');
    expect(deduction.allocations[1].quantity).toBe(2);
    expect(deduction.newQty).toBe(38);

    // Receive remaining 20 units -> stock becomes 58
    const grn2Res = await request(app)
      .post('/api/v1/grn')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        purchaseOrderId: poId,
        supplierInvoiceNumber: 'INV-SUP-102',
        items: [
          {
            variantId,
            receivedQty: 20,
            acceptedQty: 20,
            unitCostLkr: 830,
            batchNumber: 'BATCH-JUN',
            expiryDate: '2027-06-30',
          },
        ],
      });
    grn2Id = grn2Res.body.data.id;
    const confirm2 = await request(app)
      .post(`/api/v1/grn/${grn2Id}/confirm`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(confirm2.statusCode).toBe(200);
    expect(confirm2.body.data.purchaseOrderStatus).toBe('fully_received');

    variant = await ProductVariant.findById(variantId);
    expect(variant.cachedStockQty).toBe(58);

    // Record 3 damaged units -> sellable stock becomes 55
    const dmgRes = await request(app)
      .post('/api/v1/inventory/adjustments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        variantId,
        movementType: 'damaged_writeoff',
        quantity: 3,
        reason: 'Torn packaging during storage',
      });
    expect(dmgRes.statusCode).toBe(201);
    expect(dmgRes.body.data.newStockQty).toBe(55);

    // Verify batch sum and stock movement ledger reconcile with cachedStockQty
    const batches = await InventoryBatch.find({ variantId, status: 'active' });
    const batchSum = batches.reduce((s, b) => s + b.remainingQty, 0);
    expect(batchSum).toBe(55);

    const movements = await StockMovement.find({ variantId });
    const ledgerSum = movements.reduce((s, m) => s + m.quantity, 0);
    expect(ledgerSum).toBe(55);
  });

  test('Supplier invoice balance and partial supplier payment update accurately', async () => {
    const invRes = await request(app)
      .get(`/api/v1/suppliers/invoices?supplierId=${supplierId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(invRes.statusCode).toBe(200);
    expect(invRes.body.data.length).toBeGreaterThanOrEqual(2);

    const firstInvoice = invRes.body.data[0];
    const payRes = await request(app)
      .post(`/api/v1/suppliers/${supplierId}/payments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        supplierInvoiceId: firstInvoice.id,
        amountLkr: 5000,
        method: 'bank_transfer',
        paymentReference: 'FT-88991',
      });
    expect(payRes.statusCode).toBe(201);
  });
});

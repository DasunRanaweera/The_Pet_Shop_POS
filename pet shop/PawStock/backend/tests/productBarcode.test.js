const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const app = require('../app');
const { seedDatabase } = require('../scripts/seed');

let replSet;

beforeAll(async () => {
  process.env.JWT_ACCESS_SECRET = 'test_access_secret_1234567890';
  process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_1234567890';
  process.env.SEED_DEV_PASSWORD = 'TestPassword@2026!';

  replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
  });
  await mongoose.connect(replSet.getUri('pawstock_phase2_test'));
  await seedDatabase();
}, 60000);

afterAll(async () => {
  await mongoose.disconnect();
  if (replSet) {
    await replSet.stop();
  }
});

describe('Phase 2 Product, Category, Brand, Variant & Barcode API', () => {
  let adminToken = '';
  let cashierToken = '';
  let categoryId = '';
  let brandId = '';
  let productId = '';
  let variantId = '';

  beforeAll(async () => {
    const adminRes = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@pawstock.lk',
      password: 'TestPassword@2026!',
    });
    adminToken = adminRes.body.data.accessToken;

    const cashierRes = await request(app).post('/api/v1/auth/login').send({
      email: 'cashier@pawstock.lk',
      password: 'TestPassword@2026!',
    });
    cashierToken = cashierRes.body.data.accessToken;
  });

  test('Admin can create category and brand; cashier cannot create categories', async () => {
    const forbidden = await request(app)
      .post('/api/v1/categories')
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({ name: 'Reptile Care' });
    expect(forbidden.statusCode).toBe(403);

    const catRes = await request(app)
      .post('/api/v1/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Dental Chews', description: 'Oral hygiene pet treats' });
    expect(catRes.statusCode).toBe(201);
    categoryId = catRes.body.data._id;

    const brandRes = await request(app)
      .post('/api/v1/brands')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Acana', manufacturer: 'Champion Petfoods', country: 'Canada' });
    expect(brandRes.statusCode).toBe(201);
    brandId = brandRes.body.data._id;
  });

  test('Admin can generate unique SKU and EAN13/CODE128 barcodes', async () => {
    const skuRes = await request(app)
      .post('/api/v1/barcodes/generate-sku')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ productName: 'Acana Puppy', variantName: '2KG' });
    expect(skuRes.statusCode).toBe(200);
    expect(skuRes.body.data.sku).toMatch(/^ACAN-2KG-\d{4}$/);

    const eanRes = await request(app)
      .post('/api/v1/barcodes/generate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ format: 'EAN13' });
    expect(eanRes.statusCode).toBe(200);
    expect(eanRes.body.data.barcode).toMatch(/^200\d{10}$/);
  });

  test('Admin can create product with variants preserving leading zeros on barcode and 0 initial stock', async () => {
    const res = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Acana Heritage Puppy Food',
        description: 'Grain-free puppy formula',
        categoryId,
        brandId,
        petType: 'Dogs',
        storageRequirements: 'Keep in cool dry place',
        variants: [
          {
            variantName: '2 KG Bag',
            sizeOrWeight: '2 kg',
            sku: 'ACN-PUP-2KG',
            barcode: '008901234567',
            barcodeType: 'UPC',
            costPriceLkr: 5400,
            sellingPriceLkr: 6950,
            wholesalePriceLkr: 6400,
            reorderLevel: 4,
            hasExpiry: true,
          },
          {
            variantName: '6 KG Bag',
            sizeOrWeight: '6 kg',
            sku: 'ACN-PUP-6KG',
            barcode: '', // empty string should not fail sparse unique index
            barcodeType: 'CODE128',
            costPriceLkr: 14500,
            sellingPriceLkr: 18200,
            reorderLevel: 3,
            hasExpiry: true,
          },
        ],
      });

    expect(res.statusCode).toBe(201);
    expect(res.body.data.variants).toHaveLength(2);
    expect(res.body.data.variants[0].barcode).toBe('008901234567');
    expect(res.body.data.variants[0].cachedStockQty).toBe(0);
    expect(res.body.data.variants[0].sellingPriceMinor).toBe(695000);

    productId = res.body.data.id;
    variantId = res.body.data.variants[0].id;
  });

  test('Duplicate SKU and duplicate barcode are rejected with 409', async () => {
    const dupBarcode = await request(app)
      .post(`/api/v1/products/${productId}/variants`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        variantName: '10 KG Bag',
        sku: 'ACN-PUP-10KG',
        barcode: '008901234567',
        costPriceLkr: 21000,
        sellingPriceLkr: 26000,
      });
    expect(dupBarcode.statusCode).toBe(409);

    const dupSku = await request(app)
      .post(`/api/v1/products/${productId}/variants`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        variantName: '2 KG Duplicate',
        sku: 'ACN-PUP-2KG',
        costPriceLkr: 5400,
        sellingPriceLkr: 6950,
      });
    expect(dupSku.statusCode).toBe(409);
  });

  test('Barcode lookup and label generation work accurately', async () => {
    const lookupRes = await request(app)
      .get('/api/v1/products/barcode/008901234567')
      .set('Authorization', `Bearer ${cashierToken}`);
    expect(lookupRes.statusCode).toBe(200);
    expect(lookupRes.body.data.sku).toBe('ACN-PUP-2KG');

    const labelRes = await request(app)
      .post('/api/v1/barcodes/labels')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ items: [{ variantId, quantity: 3 }] });
    expect(labelRes.statusCode).toBe(200);
    expect(labelRes.body.data[0].shopName).toBe('PawStock Pet Shop');
    expect(labelRes.body.data[0].sellingPriceLkr).toBe(6950);
    expect(labelRes.body.data[0].quantity).toBe(3);
  });

  test('Cannot delete category still referenced by active products', async () => {
    const delCat = await request(app)
      .delete(`/api/v1/categories/${categoryId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delCat.statusCode).toBe(400);
  });

  test('Seeded product with historical stock movement is archived rather than deleted', async () => {
    const listRes = await request(app)
      .get('/api/v1/products?search=Premium+Dog+Food')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.statusCode).toBe(200);
    const seededId = listRes.body.data[0].id;

    const delRes = await request(app)
      .delete(`/api/v1/products/${seededId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.statusCode).toBe(200);
    expect(delRes.body.data.isActive).toBe(false);
  });
});

const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const app = require('../app');
const { seedDatabase } = require('../scripts/seed');
const User = require('../models/User');

let replSet;

beforeAll(async () => {
  process.env.JWT_ACCESS_SECRET = 'test_access_secret_1234567890';
  process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_1234567890';
  process.env.SEED_DEV_PASSWORD = 'TestPassword@2026!';

  replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
  });
  await mongoose.connect(replSet.getUri('pawstock_test'));
  await seedDatabase();
}, 60000);

afterAll(async () => {
  await mongoose.disconnect();
  if (replSet) {
    await replSet.stop();
  }
});

describe('Phase 1 Backend Foundation & Auth API', () => {
  let ownerAccessToken = '';
  let ownerRefreshToken = '';
  let cashierAccessToken = '';

  test('GET /api/v1/health returns connected status', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.database).toBe('connected');
    expect(res.body.data.currency).toBe('LKR');
  });

  test('POST /api/v1/auth/login authenticates seeded owner and returns tokens', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'owner@pawstock.lk',
      password: 'TestPassword@2026!',
    });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe('owner@pawstock.lk');
    expect(res.body.data.user.role).toBe('super_admin');
    expect(res.body.data.accessToken).toBeTruthy();
    expect(res.body.data.refreshToken).toBeTruthy();

    ownerAccessToken = res.body.data.accessToken;
    ownerRefreshToken = res.body.data.refreshToken;
  });

  test('POST /api/v1/auth/login rejects invalid password', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'owner@pawstock.lk',
      password: 'WrongPassword!',
    });

    expect(res.statusCode).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('GET /api/v1/auth/me requires valid JWT and returns user profile', async () => {
    const unauth = await request(app).get('/api/v1/auth/me');
    expect(unauth.statusCode).toBe(401);

    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${ownerAccessToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.user.email).toBe('owner@pawstock.lk');
    expect(res.body.data.businessSettings.currency).toBe('LKR');
  });

  test('POST /api/v1/auth/refresh rotates refresh token and issues new access token', async () => {
    const res = await request(app).post('/api/v1/auth/refresh').send({
      refreshToken: ownerRefreshToken,
    });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.accessToken).toBeTruthy();
    expect(res.body.data.refreshToken).toBeTruthy();
    expect(res.body.data.refreshToken).not.toBe(ownerRefreshToken);
  });

  test('RBAC blocks cashier from employee management and audit logs', async () => {
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'cashier@pawstock.lk',
      password: 'TestPassword@2026!',
    });
    cashierAccessToken = loginRes.body.data.accessToken;

    const usersRes = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${cashierAccessToken}`);
    expect(usersRes.statusCode).toBe(403);

    const auditRes = await request(app)
      .get('/api/v1/users/audit-logs')
      .set('Authorization', `Bearer ${cashierAccessToken}`);
    expect(auditRes.statusCode).toBe(403);
  });

  test('Owner can create employee user and view real dashboard overview from MongoDB', async () => {
    const createRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .send({
        name: 'Saman Kumara',
        email: 'accountant@pawstock.lk',
        password: 'StrongPassword@123',
        role: 'accountant',
        phone: '+94 77 555 1234',
        basicSalaryLkr: 75000,
      });

    expect(createRes.statusCode).toBe(201);
    expect(createRes.body.data.user.role).toBe('accountant');

    const createdUserInDb = await User.findOne({ email: 'accountant@pawstock.lk' }).select('+password');
    expect(createdUserInDb.password).not.toBe('StrongPassword@123');

    const dashRes = await request(app)
      .get('/api/v1/reports/dashboard?range=thisMonth')
      .set('Authorization', `Bearer ${ownerAccessToken}`);

    expect(dashRes.statusCode).toBe(200);
    expect(dashRes.body.data.kpis.totalProducts).toBeGreaterThanOrEqual(5);
    expect(dashRes.body.data.kpis.totalInventoryQty).toBeGreaterThan(0);
    expect(dashRes.body.data.kpis.lowStockCount).toBeGreaterThanOrEqual(1);
    expect(dashRes.body.data.kpis.nearExpiryCount).toBeGreaterThanOrEqual(1);
  });
});

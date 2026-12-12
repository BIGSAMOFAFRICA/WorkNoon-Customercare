import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';

const app = createApp();

describe('Phase 3: Customer Profiles & Order History (Live PostgreSQL)', () => {
  beforeAll(() => {
    process.env.NODE_ENV = 'test';
  });

  it('authenticates seeded customer Elena Vance, loads her profile and orders, and blocks cross-customer order access', async () => {
    const elenaAgent = request.agent(app);

    const loginRes = await elenaAgent.post('/api/auth/login').send({
      email: 'elena.vance@northstar-ops.com',
      password: 'CustomerPassword123!',
    }, 30000);
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.email).toBe('elena.vance@northstar-ops.com');

    // GET /api/customers/me
    const profileRes = await elenaAgent.get('/api/customers/me');
    expect(profileRes.status).toBe(200);
    expect(profileRes.body.customer.user.fullName).toBe('Elena Vance');

    // GET /api/customers/me/orders
    const ordersRes = await elenaAgent.get('/api/customers/me/orders');
    expect(ordersRes.status).toBe(200);
    expect(Array.isArray(ordersRes.body.orders)).toBe(true);
    expect(ordersRes.body.orders.length).toBeGreaterThanOrEqual(3);

    const ownOrderNumber = ordersRes.body.orders[0].orderNumber;
    const ownOrderRes = await elenaAgent.get(`/api/orders/${ownOrderNumber}`);
    expect(ownOrderRes.status).toBe(200);
    expect(ownOrderRes.body.order.orderNumber).toBe(ownOrderNumber);

    // Attempt to access Marcus Chen's order WN-90410 -> must be 403 Forbidden
    const otherOrderRes = await elenaAgent.get('/api/orders/WN-90410');
    expect(otherOrderRes.status).toBe(403);

    // Unauthenticated request -> must be 401
    const unauthRes = await request(app).get('/api/customers/me/orders');
    expect(unauthRes.status).toBe(401);
  }, 30000);
});

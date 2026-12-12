import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';

const app = createApp();

describe('Phase 6: Admin refund and customer management', () => {
  it('allows an administrator to load real stats, refunds, and customers', async () => {
    const adminAgent = request.agent(app);
    const login = await adminAgent.post('/api/auth/admin/login').send({
      email: 'admin@worknoon.com',
      password: process.env.ADMIN_PASSWORD,
    });
    expect(login.status).toBe(200);

    const stats = await adminAgent.get('/api/admin/dashboard/stats');
    expect(stats.status).toBe(200);
    expect(stats.body.stats).toMatchObject({
      totalCustomers: expect.any(Number),
      totalOrders: expect.any(Number),
      totalRefunds: expect.any(Number),
      approvedRefunds: expect.any(Number),
      deniedRefunds: expect.any(Number),
      escalatedRefunds: expect.any(Number),
    }, 30000);

    const refunds = await adminAgent.get('/api/admin/refunds');
    expect(refunds.status).toBe(200);
    expect(Array.isArray(refunds.body.refunds)).toBe(true);

    const customers = await adminAgent.get('/api/admin/customers');
    expect(customers.status).toBe(200);
    expect(Array.isArray(customers.body.customers)).toBe(true);
  }, 30000);

  it('blocks customers from admin management endpoints', async () => {
    const customerAgent = request.agent(app);
    const login = await customerAgent.post('/api/auth/login').send({
      email: 'elena.vance@northstar-ops.com',
      password: 'CustomerPassword123!',
    });
    expect(login.status).toBe(200);

    const stats = await customerAgent.get('/api/admin/dashboard/stats');
    expect(stats.status).toBe(403);

    const refunds = await customerAgent.get('/api/admin/refunds');
    expect(refunds.status).toBe(403);

    const customers = await customerAgent.get('/api/admin/customers');
    expect(customers.status).toBe(403);
  });
});

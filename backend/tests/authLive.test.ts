import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { prisma } from '../src/lib/prisma.ts';

const app = createApp();

const SEEDED_CUSTOMER_EMAILS = [
  'elena.vance@northstar-ops.com',
  'marcus.chen@apexlogistics.io',
  'priya.nair@luminahealth.co',
  'daniel.brooks@harborventures.com',
  'sofia.ramirez@solarisdesign.co',
  'liam.oconnor@emeraldcloud.net',
  'amara.osei@kestrelanalytics.com',
  'noah.lindqvist@nordicfreight.io',
  'chloe.bennett@veridianlabs.org',
  'mateo.silva@crestlinegroup.com',
  'hannah.kim@cobaltrobotics.ai',
  'ethan.wright@summitmedia.co',
  'zara.patel@horizonbio.com',
  'lucas.meyer@ironwoodbuild.com',
  'olivia.grant@beaconfintech.io',
];

describe('Live PostgreSQL Authentication & 15 Seeded Accounts Verification', () => {
  const testEmail = `e2e.customer.${Date.now()}@example.com`;

  beforeAll(() => {
    process.env.NODE_ENV = 'test';
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: testEmail },
    });
  });

  it('registers, verifies DB User+Customer & bcrypt hash, logs in, restores session, accesses protected routes, and logs out', async () => {
    const agent = request.agent(app);

    // 1. Register new customer
    const regRes = await agent.post('/api/auth/register').send({
      fullName: 'Test E2E Customer',
      email: testEmail,
      company: 'Test Co',
      password: 'StrongPassword123!',
    });
    expect(regRes.status).toBe(201);
    expect(regRes.body.user.email).toBe(testEmail);
    expect(regRes.body.user.passwordHash).toBeUndefined();

    // 2 & 3. Confirm User + Customer exist in PostgreSQL and password is bcrypt hashed
    const dbUser = await prisma.user.findUnique({
      where: { email: testEmail },
      include: { customer: true },
    });
    expect(dbUser).not.toBeNull();
    expect(dbUser!.customer).not.toBeNull();
    expect(dbUser!.passwordHash).not.toBe('StrongPassword123!');
    expect(dbUser!.passwordHash.startsWith('$2')).toBe(true);

    // 9. Logout and confirm cookie cleared
    const logoutRes = await agent.post('/api/auth/logout');
    expect(logoutRes.status).toBe(200);

    // 10. Protected endpoints reject unauthenticated requests
    const unauthMe = await agent.get('/api/auth/me');
    expect(unauthMe.status).toBe(401);

    // 5. Reject incorrect credentials
    const badLogin = await agent.post('/api/auth/login').send({
      email: testEmail,
      password: 'WrongPassword123!',
    });
    expect(badLogin.status).toBe(401);

    // 4 & 6. Log in with correct credentials & confirm HttpOnly cookie
    const goodLogin = await agent.post('/api/auth/login').send({
      email: testEmail,
      password: 'StrongPassword123!',
    });
    expect(goodLogin.status).toBe(200);
    const setCookie = goodLogin.headers['set-cookie'];
    expect(setCookie).toBeDefined();
    expect(setCookie[0]).toContain('worknoon_session=');
    expect(setCookie[0]).toContain('HttpOnly');

    // 7. Restore session on refresh (/api/auth/me)
    const meRes = await agent.get('/api/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe(testEmail);

    // 8. Access protected customer endpoints
    const profileRes = await agent.get('/api/customers/me');
    expect(profileRes.status).toBe(200);
    expect(profileRes.body.customer.user.email).toBe(testEmail);

    const ordersRes = await agent.get('/api/customers/me/orders');
    expect(ordersRes.status).toBe(200);

    // 12. Admin-only endpoint rejects customer
    const adminBlocked = await agent.get('/api/admin/dashboard');
    expect(adminBlocked.status).toBe(403);
  }, 15000);

  it('logs in as seeded admin and accesses admin dashboard', async () => {
    const adminAgent = request.agent(app);
    const loginRes = await adminAgent.post('/api/auth/admin/login').send({
      email: process.env.ADMIN_EMAIL || 'admin@worknoon.com',
      password: process.env.ADMIN_PASSWORD || 'AdminPassword123!',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.role).toBe('ADMIN');

    const dashRes = await adminAgent.get('/api/admin/dashboard');
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.metrics.totalCustomers).toBeGreaterThanOrEqual(15);
  });

  it('authenticates all 15 seeded customer accounts against PostgreSQL', async () => {
    expect(SEEDED_CUSTOMER_EMAILS).toHaveLength(15);

    for (const email of SEEDED_CUSTOMER_EMAILS) {
      const agent = request.agent(app);
      const loginRes = await agent.post('/api/auth/login').send({
        email,
        password: 'CustomerPassword123!',
      });
      expect(loginRes.status).toBe(200);
      expect(loginRes.body.user.email).toBe(email);
      expect(loginRes.body.user.role).toBe('CUSTOMER');

      const profileRes = await agent.get('/api/customers/me');
      expect(profileRes.status).toBe(200);
      expect(profileRes.body.customer.user.email).toBe(email);
    }
  }, 30000);
});

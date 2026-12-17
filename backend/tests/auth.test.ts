import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

interface StoredUser {
  id: string;
  email: string;
  passwordHash: string;
  fullName: string;
  company: string | null;
  phone: string | null;
  location: string | null;
  tier: string;
  defaultPayoutMethod: string;
  backupPayoutMethod: string;
  role: 'CUSTOMER' | 'ADMIN';
  isDemoAccount: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const mockUsers = new Map<string, StoredUser>();
let idCounter = 1;

function pickSelect(user: StoredUser, select?: Record<string, boolean>) {
  if (!select) return { ...user };
  const result: Record<string, unknown> = {};
  for (const [key, enabled] of Object.entries(select)) {
    if (enabled && key in user) {
      result[key] = user[key as keyof StoredUser];
    }
  }
  return result;
}

vi.mock('../src/lib/prisma.ts', () => {
  const userDelegate = {
    findUnique: vi.fn(
        async ({
          where,
          select,
        }: {
          where: { id?: string; email?: string };
          select?: Record<string, boolean>;
        }) => {
          let found: StoredUser | undefined;
          if (where.id) {
            found = Array.from(mockUsers.values()).find((u) => u.id === where.id);
          } else if (where.email) {
            found = mockUsers.get(where.email);
          }
          return found ? pickSelect(found, select) : null;
        }
      ),
      create: vi.fn(
        async ({
          data,
          select,
        }: {
          data: Partial<StoredUser> & {
            email: string;
            passwordHash: string;
            fullName: string;
          };
          select?: Record<string, boolean>;
        }) => {
          const now = new Date();
          const newUser: StoredUser = {
            id: `usr_${idCounter++}`,
            email: data.email,
            passwordHash: data.passwordHash,
            fullName: data.fullName,
            company: data.company ?? null,
            phone: data.phone ?? null,
            location: data.location ?? null,
            tier: data.tier ?? 'Worknoon Standard',
            defaultPayoutMethod:
              data.defaultPayoutMethod ?? 'Original Payment Method',
            backupPayoutMethod:
              data.backupPayoutMethod ?? 'Worknoon Wallet Credit (Instant)',
            role: data.role ?? 'CUSTOMER',
            isDemoAccount: false,
            createdAt: now,
            updatedAt: now,
          };
          mockUsers.set(newUser.email, newUser);
          return pickSelect(newUser, select);
        }
      ),
      update: vi.fn(
        async ({
          where,
          data,
          select,
        }: {
          where: { id: string };
          data: Partial<StoredUser>;
          select?: Record<string, boolean>;
        }) => {
          const existing = Array.from(mockUsers.values()).find(
            (u) => u.id === where.id
          );
          if (!existing) throw new Error('Not found');
          Object.assign(existing, data, { updatedAt: new Date() });
          return pickSelect(existing, select);
        }
      ),
      count: vi.fn(
        async ({ where }: { where?: { role?: 'CUSTOMER' | 'ADMIN' } } = {}) => {
          const all = Array.from(mockUsers.values());
          if (!where?.role) return all.length;
          return all.filter((u) => u.role === where.role).length;
        }
      ),
  };

  const customerDelegate = {
    create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
      id: `cust_${idCounter++}`,
      ...data,
    })),
  };

  return {
    prisma: {
      user: userDelegate,
      customer: customerDelegate,
      $transaction: vi.fn(
        async (fn: (tx: { user: typeof userDelegate; customer: typeof customerDelegate }) => Promise<unknown>) =>
          fn({ user: userDelegate, customer: customerDelegate })
      ),
    },
  };
});

import { createApp } from '../src/app.ts';
import { hashPassword } from '../src/utils/password.ts';

const app = createApp();

describe('WORKNOON Authentication & Authorization API', () => {
  beforeAll(() => {
    process.env.NODE_ENV = 'test';
  });

  beforeEach(async () => {
    mockUsers.clear();
    idCounter = 1;

    const adminHash = await hashPassword('AdminPassword123!');
    mockUsers.set('admin@worknoon.com', {
      id: 'usr_admin_1',
      email: 'admin@worknoon.com',
      passwordHash: adminHash,
      fullName: 'Worknoon Admin',
      company: 'WORKNOON',
      phone: null,
      location: null,
      tier: 'Administrator',
      defaultPayoutMethod: 'Original Payment Method',
      backupPayoutMethod: 'Worknoon Wallet Credit (Instant)',
      role: 'ADMIN',
      isDemoAccount: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  });

  it('registers a new customer, hashes password, and sets HttpOnly cookie', async () => {
    const res = await request(app).post('/api/auth/register').send({
      fullName: 'Elena Vance',
      email: 'elena.vance@northstar-ops.com',
      company: 'Northstar Ops',
      password: 'StrongPassword123!',
    });

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({
      email: 'elena.vance@northstar-ops.com',
      fullName: 'Elena Vance',
      role: 'CUSTOMER',
    });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.token).toBeUndefined();

    const cookies = res.headers['set-cookie'];
    expect(cookies).toBeDefined();
    expect(cookies[0]).toContain('worknoon_session=');
    expect(cookies[0]).toContain('HttpOnly');

    const stored = mockUsers.get('elena.vance@northstar-ops.com');
    expect(stored?.passwordHash).not.toBe('StrongPassword123!');
    expect(stored?.passwordHash.startsWith('$2')).toBe(true);
  });

  it('rejects weak passwords and duplicate registrations', async () => {
    const weakRes = await request(app).post('/api/auth/register').send({
      fullName: 'Test User',
      email: 'weak@example.com',
      password: 'short',
    });
    expect(weakRes.status).toBe(400);

    await request(app).post('/api/auth/register').send({
      fullName: 'First User',
      email: 'dup@example.com',
      password: 'StrongPassword123!',
    });

    const dupRes = await request(app).post('/api/auth/register').send({
      fullName: 'Second User',
      email: 'dup@example.com',
      password: 'StrongPassword123!',
    });
    expect(dupRes.status).toBe(409);
  });

  it('logs in a customer, fetches /api/auth/me, and logs out', async () => {
    await request(app).post('/api/auth/register').send({
      fullName: 'Marcus Chen',
      email: 'marcus@apex.io',
      password: 'CustomerPassword123!',
    });

    const agent = request.agent(app);

    const badLogin = await agent.post('/api/auth/login').send({
      email: 'marcus@apex.io',
      password: 'WrongPassword123!',
    });
    expect(badLogin.status).toBe(401);

    const goodLogin = await agent.post('/api/auth/login').send({
      email: 'marcus@apex.io',
      password: 'CustomerPassword123!',
    });
    expect(goodLogin.status).toBe(200);
    expect(goodLogin.body.user.role).toBe('CUSTOMER');

    const meRes = await agent.get('/api/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('marcus@apex.io');

    const logoutRes = await agent.post('/api/auth/logout');
    expect(logoutRes.status).toBe(200);

    const afterLogoutMe = await agent.get('/api/auth/me');
    expect(afterLogoutMe.status).toBe(401);
  }, 30000);

  it('enforces role separation between customer and admin logins and routes', async () => {
    // Register a customer
    const customerAgent = request.agent(app);
    const regRes = await customerAgent.post('/api/auth/register').send({
      fullName: 'Priya Nair',
      email: 'priya@lumina.co',
      password: 'CustomerPassword123!',
    });
    const customerId = regRes.body.user.id;

    // Customer cannot log in via admin endpoint
    const custAsAdmin = await request(app).post('/api/auth/admin/login').send({
      email: 'priya@lumina.co',
      password: 'CustomerPassword123!',
    });
    expect(custAsAdmin.status).toBe(401);

    // Admin cannot log in via customer endpoint
    const adminAsCust = await request(app).post('/api/auth/login').send({
      email: 'admin@worknoon.com',
      password: 'AdminPassword123!',
    });
    expect(adminAsCust.status).toBe(401);

    // Customer cannot access admin dashboard
    const forbiddenAdmin = await customerAgent.get('/api/admin/dashboard');
    expect(forbiddenAdmin.status).toBe(403);

    // Customer can access own profile & own summary
    const ownProfile = await customerAgent.get('/api/customer/profile');
    expect(ownProfile.status).toBe(200);
    expect(ownProfile.body.profile.id).toBe(customerId);

    // Customer cannot access another customer's record
    const crossCustomer = await customerAgent.get('/api/customer/usr_other_999/summary');
    expect(crossCustomer.status).toBe(403);

    // Unauthenticated request is rejected
    const unauthAdmin = await request(app).get('/api/admin/dashboard');
    expect(unauthAdmin.status).toBe(401);

    // Admin can log in via admin login and access admin dashboard
    const adminAgent = request.agent(app);
    const adminLogin = await adminAgent.post('/api/auth/admin/login').send({
      email: 'admin@worknoon.com',
      password: 'AdminPassword123!',
    });
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.body.user.role).toBe('ADMIN');

    const adminDash = await adminAgent.get('/api/admin/dashboard');
    expect(adminDash.status).toBe(200);
    expect(adminDash.body.metrics.totalCustomers).toBe(1);
    expect(adminDash.body.metrics.totalAdmins).toBe(1);

    // Admin is blocked from customer-only endpoints
    const adminOnCustomer = await adminAgent.get('/api/customer/profile');
    expect(adminOnCustomer.status).toBe(403);
  }, 30000);

  it('keeps customer and admin sessions separate in the same browser', async () => {
    const agent = request.agent(app);
    const customerLogin = await agent.post('/api/auth/register').send({
      fullName: 'Portal Customer',
      email: 'portal.customer@example.com',
      password: 'CustomerPassword123!',
    });
    expect(customerLogin.status).toBe(201);

    const adminLogin = await agent.post('/api/auth/admin/login').send({
      email: 'admin@worknoon.com',
      password: 'AdminPassword123!',
    });
    expect(adminLogin.status).toBe(200);

    const customerLoginAgain = await agent.post('/api/auth/login').send({
      email: 'portal.customer@example.com',
      password: 'CustomerPassword123!',
    });
    expect(customerLoginAgain.status).toBe(200);

    const adminDashboard = await agent.get('/api/admin/dashboard');
    expect(adminDashboard.status).toBe(200);

    const customerSession = await agent
      .get('/api/auth/me')
      .set('X-Worknoon-Auth-Scope', 'customer');
    expect(customerSession.status).toBe(200);
    expect(customerSession.body.user.role).toBe('CUSTOMER');

    const adminSession = await agent
      .get('/api/auth/me')
      .set('X-Worknoon-Auth-Scope', 'admin');
    expect(adminSession.status).toBe(200);
    expect(adminSession.body.user.role).toBe('ADMIN');
  });
});

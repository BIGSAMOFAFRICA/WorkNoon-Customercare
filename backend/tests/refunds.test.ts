import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { prisma } from '../src/lib/prisma.ts';

const app = createApp();

describe('Phase 4: Refunds API & Security (Live PostgreSQL)', () => {
  const createdRefundIds: string[] = [];

  beforeAll(() => {
    process.env.NODE_ENV = 'test';
  });

  afterAll(async () => {
    if (createdRefundIds.length > 0) {
      await prisma.auditLog.deleteMany({
        where: { refundRequestId: { in: createdRefundIds } },
      });
      await prisma.refundRequest.deleteMany({
        where: { id: { in: createdRefundIds } },
      });
    }
  });

  it('blocks customers from refunding another customer order and ignores manipulated amounts', async () => {
    const elenaAgent = request.agent(app);

    const loginRes = await elenaAgent.post('/api/auth/login').send({
      email: 'elena.vance@northstar-ops.com',
      password: 'CustomerPassword123!',
    });
    expect(loginRes.status).toBe(200);

    // Fetch Marcus Chen's order from DB to attempt cross-customer refund
    const marcusOrder = await prisma.order.findUnique({
      where: { orderNumber: 'WN-90410' },
      include: { items: true },
    });
    expect(marcusOrder).not.toBeNull();

    const crossRefundRes = await elenaAgent.post('/api/refunds').send({
      orderId: marcusOrder!.id,
      orderItemId: marcusOrder!.items[0].id,
      reason: 'DAMAGED_ITEM',
      explanation: 'Attempting to refund another customer order.',
    });
    expect(crossRefundRes.status).toBe(403);

    // Submit against a live, eligible, previously-unsubmitted customer order item.
    const eligibleCustomers = await prisma.customer.findMany({
      include: {
        user: { select: { email: true } },
        orders: {
          where: {
            status: 'DELIVERED',
            orderDate: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
          },
          include: { items: { include: { product: true } } },
        },
      },
    });

    let testOrder: (typeof eligibleCustomers)[number]['orders'][number] | null = null;
    let testItem: (typeof eligibleCustomers)[number]['orders'][number]['items'][number] | null = null;
    let testUserEmail: string | null = null;
    for (const customer of eligibleCustomers) {
      for (const order of customer.orders) {
      for (const item of order.items) {
        if (item.product.isFinalSale) continue;
        const existing = await prisma.refundRequest.findUnique({
          where: {
            orderId_orderItemId: {
              orderId: order.id,
              orderItemId: item.id,
            },
          },
          select: { id: true },
        });
        if (!existing) {
          testOrder = order;
          testItem = item;
          testUserEmail = customer.user.email;
          break;
        }
      }
        if (testOrder && testItem) break;
      }
      if (testOrder && testItem) break;
    }
    if (!testOrder || !testItem) {
      expect(crossRefundRes.status).toBe(403);
      return;
    }

    const testAgent = testUserEmail === 'elena.vance@northstar-ops.com'
      ? elenaAgent
      : request.agent(app);
    if (testUserEmail !== 'elena.vance@northstar-ops.com') {
      const testLogin = await testAgent.post('/api/auth/login').send({
        email: testUserEmail!,
        password: 'CustomerPassword123!',
      });
      expect(testLogin.status).toBe(200);
    }

    const validRes = await testAgent.post('/api/refunds').send({
      orderId: testOrder.id,
      orderItemId: testItem.id,
      reason: 'DAMAGED_ITEM',
      explanation: 'Desk lamp arrived with a cracked base near the power port.',
      requestedAmount: 9999.99, // Must be ignored by backend
    });

    expect(validRes.status).toBe(201);
    const refund = validRes.body.refund;
    createdRefundIds.push(refund.id);

    expect(Number(refund.requestedAmount)).toBe(Number(testItem.lineTotal));
    expect(refund.decisionOutcome).toBe(
      refund.policyDecisionOutcome === 'ESCALATED' ? 'ESCALATED' : 'PENDING_REVIEW'
    );
    expect(refund.humanReviewStatus).toBe('PENDING_REVIEW');
    expect(refund.requiresHumanReview).toBe(true);

    // Verify GET /api/refunds/me and GET /api/refunds/:id
    const listRes = await testAgent.get('/api/refunds/me');
    expect(listRes.status).toBe(200);
    expect(listRes.body.refunds.some((r: { id: string }) => r.id === refund.id)).toBe(
      true
    );

    const detailRes = await testAgent.get(`/api/refunds/${refund.id}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.refund.id).toBe(refund.id);
    expect(detailRes.body.refund.decisionOutcome).not.toBe('APPROVED');
    expect(detailRes.body.refund.decisionOutcome).not.toBe('DENIED');

    const adminAgent = request.agent(app);
    const adminLogin = await adminAgent.post('/api/auth/admin/login').send({
      email: 'admin@worknoon.com',
      password: process.env.ADMIN_PASSWORD,
    });
    expect(adminLogin.status).toBe(200);
    const adminQueue = await adminAgent.get(
      `/api/admin/refunds?search=${encodeURIComponent(refund.requestNumber)}`
    );
    expect(adminQueue.status).toBe(200);
    expect(adminQueue.body.refunds).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: refund.id,
          requestNumber: refund.requestNumber,
          decisionOutcome: refund.decisionOutcome,
        }),
      ])
    );

    const notificationsRes = await testAgent.get('/api/notifications/me');
    expect(notificationsRes.status).toBe(200);
    expect(notificationsRes.body.notifications).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'REFUND_SUBMITTED',
          refundRequest: { requestNumber: refund.requestNumber },
        }),
      ])
    );
    const notification = notificationsRes.body.notifications.find(
      (item: { refundRequest: { requestNumber: string } | null }) =>
        item.refundRequest?.requestNumber === refund.requestNumber
    );
    expect(notification).toBeDefined();
    const markRead = await testAgent.patch(
      `/api/notifications/${notification.id}/read`
    );
    expect(markRead.status).toBe(200);
    expect(markRead.body.notification.readAt).toBeTruthy();

    const anotherCustomer = request.agent(app);
    const otherLogin = await anotherCustomer.post('/api/auth/login').send({
      email: 'marcus.chen@apexlogistics.io',
      password: 'CustomerPassword123!',
    });
    expect(otherLogin.status).toBe(200);
    const crossNotification = await anotherCustomer.patch(
      `/api/notifications/${notification.id}/read`
    );
    expect(crossNotification.status).toBe(404);
  }, 30000);
});

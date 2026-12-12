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

    // Now submit a valid refund on Elena's own order WN-90482, attempting to manipulate requestedAmount
    const elenaOrder = await prisma.order.findUnique({
      where: { orderNumber: 'WN-90482' },
      include: { items: { include: { product: true } } },
    });
    const lampItem = elenaOrder!.items.find(
      (i) => i.product.sku === 'WN-HW-101'
    )!;

    const validRes = await elenaAgent.post('/api/refunds').send({
      orderId: elenaOrder!.id,
      orderItemId: lampItem.id,
      reason: 'DAMAGED_ITEM',
      explanation: 'Desk lamp arrived with a cracked base near the power port.',
      requestedAmount: 9999.99, // Must be ignored by backend
    });

    expect(validRes.status).toBe(201);
    const refund = validRes.body.refund;
    createdRefundIds.push(refund.id);

    expect(Number(refund.requestedAmount)).toBe(Number(lampItem.lineTotal));
    expect(refund.decisionOutcome).toBe('APPROVED');

    // Verify GET /api/refunds/me and GET /api/refunds/:id
    const listRes = await elenaAgent.get('/api/refunds/me');
    expect(listRes.status).toBe(200);
    expect(listRes.body.refunds.some((r: { id: string }) => r.id === refund.id)).toBe(
      true
    );

    const detailRes = await elenaAgent.get(`/api/refunds/${refund.id}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.refund.id).toBe(refund.id);
  }, 30000);
});

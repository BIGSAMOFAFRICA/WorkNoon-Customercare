import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

const { analyseRefundMock } = vi.hoisted(() => ({
  analyseRefundMock: vi.fn(),
}));

vi.mock('../src/services/refundAiAnalysis.ts', () => ({
  analyseRefundWithGemini: analyseRefundMock,
}));

import { createApp } from '../src/app.ts';
import { prisma } from '../src/lib/prisma.ts';

const app = createApp();
let testOrderId: string | null = null;
let testRefundId: string | null = null;

afterAll(async () => {
  if (testRefundId) {
    await prisma.auditLog.deleteMany({
      where: { refundRequestId: testRefundId },
    });
    await prisma.refundRequest.deleteMany({ where: { id: testRefundId } });
  }
  if (testOrderId) {
    await prisma.order.deleteMany({ where: { id: testOrderId } });
  }
});

beforeEach(() => {
  analyseRefundMock.mockRejectedValue(new Error('simulated Gemini outage'));
});

describe('Refund submission when Gemini is unavailable', () => {
  it('keeps the refund request and records failed AI analysis without deciding it', async () => {
    const customer = await prisma.customer.findFirst({
      where: { user: { email: 'elena.vance@northstar-ops.com' } },
    });
    const product = await prisma.product.findFirst({
      where: { isFinalSale: false },
    });
    expect(customer).not.toBeNull();
    expect(product).not.toBeNull();

    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const order = await prisma.order.create({
      data: {
        orderNumber: `WN-AI-FAIL-${suffix}`,
        customerId: customer!.id,
        orderDate: new Date(),
        status: 'DELIVERED',
        subtotal: 30,
        total: 30,
        paymentMethod: 'Test card',
        shippingAddress: 'Test address',
        items: {
          create: {
            productId: product!.id,
            quantity: 1,
            unitPrice: 30,
            lineTotal: 30,
          },
        },
      },
      include: { items: true },
    });
    testOrderId = order.id;

    const customerAgent = request.agent(app);
    const login = await customerAgent.post('/api/auth/login').send({
      email: 'elena.vance@northstar-ops.com',
      password: 'CustomerPassword123!',
    });
    expect(login.status).toBe(200);

    const submission = await customerAgent.post('/api/refunds').send({
      orderId: order.id,
      orderItemId: order.items[0].id,
      reason: 'DAMAGED_ITEM',
      explanation: 'The item arrived with damage to the outer housing.',
    });
    expect(submission.status).toBe(201);
    const refundId = submission.body.refund.id as string;
    testRefundId = refundId;
    expect(submission.body.refund.decisionOutcome).not.toBe('APPROVED');
    expect(submission.body.refund.decisionOutcome).not.toBe('DENIED');

    let failedAnalysis: {
      aiAnalysisStatus: string;
      decisionOutcome: string;
    } | null = null;
    for (let attempt = 0; attempt < 30; attempt += 1) {
      failedAnalysis = await prisma.refundRequest.findUnique({
        where: { id: refundId },
        select: { aiAnalysisStatus: true, decisionOutcome: true },
      });
      if (failedAnalysis?.aiAnalysisStatus === 'FAILED') break;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }

    expect(analyseRefundMock).toHaveBeenCalledOnce();
    expect(failedAnalysis?.aiAnalysisStatus).toBe('FAILED');
    expect(failedAnalysis?.decisionOutcome).not.toBe('APPROVED');
    expect(failedAnalysis?.decisionOutcome).not.toBe('DENIED');
  }, 20000);
});

import request from 'supertest';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.ts';
import { prisma } from '../src/lib/prisma.ts';

const { analyseRefundMock } = vi.hoisted(() => ({
  analyseRefundMock: vi.fn(),
}));

vi.mock('../src/services/refundAiAnalysis.ts', () => ({
  analyseRefundWithGemini: analyseRefundMock,
}));

const app = createApp();

describe('Phase 6: Admin refund and customer management', () => {
  const testRefundIds: string[] = [];
  const testOrderIds: string[] = [];

  afterAll(async () => {
    if (testRefundIds.length > 0) {
      await prisma.auditLog.deleteMany({
        where: { refundRequestId: { in: testRefundIds } },
      });
      await prisma.refundRequest.deleteMany({
        where: { id: { in: testRefundIds } },
      });
    }
    if (testOrderIds.length > 0) {
      await prisma.order.deleteMany({ where: { id: { in: testOrderIds } } });
    }
  });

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
      totalRequestedAmount: expect.any(Number),
      totalApprovedAmount: expect.any(Number),
    });

    const refunds = await adminAgent.get('/api/admin/refunds');
    expect(refunds.status).toBe(200);
    expect(Array.isArray(refunds.body.refunds)).toBe(true);
    expect(refunds.body.pagination).toMatchObject({
      page: 1,
      pageSize: 25,
      total: expect.any(Number),
      totalPages: expect.any(Number),
    });

    const customers = await adminAgent.get('/api/admin/customers');
    expect(customers.status).toBe(200);
    expect(Array.isArray(customers.body.customers)).toBe(true);
  }, 30000);

  it('records human approve, reject, escalation, audit, and customer notifications', async () => {
    const adminAgent = request.agent(app);
    const adminLogin = await adminAgent.post('/api/auth/admin/login').send({
      email: 'admin@worknoon.com',
      password: process.env.ADMIN_PASSWORD,
    });
    expect(adminLogin.status).toBe(200);

    const customer = await prisma.customer.findFirst({
      where: { user: { email: 'elena.vance@northstar-ops.com' } },
    });
    const product = await prisma.product.findFirst({
      where: { isFinalSale: false },
    });
    const finalSaleProduct = await prisma.product.findFirst({
      where: { isFinalSale: true },
    });
    expect(customer).not.toBeNull();
    expect(product).not.toBeNull();
    expect(finalSaleProduct).not.toBeNull();

    const createPendingRefund = async (
      label: string,
      selectedProduct = product!
    ) => {
      const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const order = await prisma.order.create({
        data: {
          orderNumber: `WN-TEST-${suffix}`,
          customerId: customer!.id,
          orderDate: new Date(),
          status: 'DELIVERED',
          subtotal: 30,
          total: 30,
          paymentMethod: 'Test card',
          shippingAddress: 'Test address',
          items: {
            create: {
              productId: selectedProduct.id,
              quantity: 1,
              unitPrice: 30,
              lineTotal: 30,
            },
          },
        },
        include: { items: true },
      });
      testOrderIds.push(order.id);

      const refund = await prisma.refundRequest.create({
        data: {
          requestNumber: `RF-TEST-${suffix}`,
          customerId: customer!.id,
          orderId: order.id,
          orderItemId: order.items[0].id,
          productId: selectedProduct.id,
          reason: 'DAMAGED_ITEM',
          explanation: `Test workflow request for ${label}.`,
          requestedAmount: 30,
          decisionOutcome: 'PENDING_REVIEW',
          decisionExplanation: 'Awaiting administrator review.',
          policyRulesTriggered: selectedProduct.isFinalSale
            ? ['FINAL_SALE_INELIGIBLE']
            : [],
          requiresHumanReview: true,
          humanReviewStatus: 'PENDING_REVIEW',
          policyDecisionOutcome: selectedProduct.isFinalSale ? 'DENIED' : 'APPROVED',
          policyDecisionExplanation: selectedProduct.isFinalSale
            ? 'Final-sale items are not eligible.'
            : 'Within the configured test policy window.',
        },
      });
      testRefundIds.push(refund.id);
      return refund;
    };

    const approveTarget = await createPendingRefund('approval');
    const aiTarget = await createPendingRefund('AI assessment');
    analyseRefundMock.mockResolvedValue({
      summary: 'The complaint describes a damaged item.',
      detected_issue: 'Physical damage',
      extracted_details: { item_condition: 'damaged' },
      missing_information: [],
      risk_flags: [],
      recommendation: 'APPROVE',
      explanation: 'The complaint is consistent with the requested refund reason.',
    });
    const aiAssessment = await adminAgent
      .post(`/api/admin/refunds/${aiTarget.id}/ai-assessment`)
      .send();
    expect(aiAssessment.status).toBe(200);
    expect(aiAssessment.body.refund.aiAnalysisStatus).toBe('AVAILABLE');
    expect(aiAssessment.body.refund.aiRecommendation).toBe('APPROVE');
    expect(aiAssessment.body.refund.decisionOutcome).toBe('PENDING_REVIEW');

    const approve = await adminAgent
      .patch(`/api/admin/refunds/${approveTarget.id}/review`)
      .send({ action: 'APPROVE', reason: 'Reviewed damage evidence.' });
    expect(approve.status).toBe(200);
    expect(approve.body.refund.decisionOutcome).toBe('APPROVED');
    expect(approve.body.refund.approvedAmount).toBe('30');
    expect(approve.body.refund.reviewedById).toBe(adminLogin.body.user.id);

    const duplicate = await adminAgent
      .patch(`/api/admin/refunds/${approveTarget.id}/review`)
      .send({ action: 'DENY', reason: 'A later conflicting decision.' });
    expect(duplicate.status).toBe(409);

    const finalSaleTarget = await createPendingRefund(
      'final-sale restriction',
      finalSaleProduct!
    );
    const blockedApproval = await adminAgent
      .patch(`/api/admin/refunds/${finalSaleTarget.id}/review`)
      .send({ action: 'APPROVE' });
    expect(blockedApproval.status).toBe(409);
    const stillPending = await prisma.refundRequest.findUniqueOrThrow({
      where: { id: finalSaleTarget.id },
    });
    expect(stillPending.decisionOutcome).toBe('PENDING_REVIEW');

    const denyTarget = await createPendingRefund('rejection');
    const deny = await adminAgent
      .patch(`/api/admin/refunds/${denyTarget.id}/review`)
      .send({ action: 'DENY', reason: 'Evidence does not support the stated damage.' });
    expect(deny.status).toBe(200);
    expect(deny.body.refund.decisionOutcome).toBe('DENIED');

    const escalateTarget = await createPendingRefund('escalation');
    const escalate = await adminAgent
      .patch(`/api/admin/refunds/${escalateTarget.id}/review`)
      .send({ action: 'ESCALATE', reason: 'Conflicting information needs specialist review.' });
    expect(escalate.status).toBe(200);
    expect(escalate.body.refund.decisionOutcome).toBe('ESCALATED');
    expect(escalate.body.refund.humanReviewStatus).toBe('PENDING_REVIEW');

    const infoTarget = await createPendingRefund('additional information');
    const requestInfo = await adminAgent
      .patch(`/api/admin/refunds/${infoTarget.id}/review`)
      .send({
        action: 'REQUEST_INFO',
        reason: 'Please provide a photo showing the damaged product.',
      });
    expect(requestInfo.status).toBe(200);
    expect(requestInfo.body.refund.decisionOutcome).toBe('ESCALATED');

    const customerAgent = request.agent(app);
    const customerLogin = await customerAgent.post('/api/auth/login').send({
      email: 'elena.vance@northstar-ops.com',
      password: 'CustomerPassword123!',
    });
    expect(customerLogin.status).toBe(200);
    const notifications = await customerAgent.get('/api/notifications/me');
    expect(notifications.status).toBe(200);
    expect(notifications.body.notifications).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: 'REFUND_APPROVED' }),
        expect.objectContaining({ type: 'REFUND_REJECTED' }),
        expect.objectContaining({ type: 'REFUND_ESCALATED' }),
        expect.objectContaining({ type: 'REFUND_INFO_REQUESTED' }),
      ])
    );

    const auditRows = await prisma.auditLog.findMany({
      where: { refundRequestId: { in: testRefundIds } },
    });
    expect(auditRows.map((row) => row.action)).toEqual(
      expect.arrayContaining([
        'ADMIN_APPROVED_REFUND',
        'ADMIN_DENIED_REFUND',
        'ADMIN_ESCALATED_REFUND',
        'ADMIN_REQUESTED_ADDITIONAL_INFORMATION',
        'ADMIN_REQUESTED_GEMINI_REFUND_ASSESSMENT',
      ])
    );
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

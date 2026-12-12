import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.ts';
import { requireAuth, requireRole } from '../middleware/auth.ts';
import { evaluateRefundPolicy } from '../services/refundPolicy.ts';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('ADMIN'));

adminRouter.get('/dashboard', async (_req: Request, res: Response) => {
  const [customerCount, adminCount] = await Promise.all([
    prisma.user.count({ where: { role: 'CUSTOMER' } }),
    prisma.user.count({ where: { role: 'ADMIN' } }),
  ]);

  res.status(200).json({
    metrics: {
      totalCustomers: customerCount,
      totalAdmins: adminCount,
      systemStatus: 'operational',
    },
  });
});

adminRouter.get('/dashboard/stats', async (_req: Request, res: Response) => {
  const [
    totalCustomers,
    totalOrders,
    totalRefunds,
    pendingRefunds,
    approvedRefunds,
    deniedRefunds,
    escalatedRefunds,
    approvedRequests,
    refunds,
    recentAudit,
  ] = await Promise.all([
    prisma.user.count({ where: { role: 'CUSTOMER' } }),
    prisma.order.count(),
    prisma.refundRequest.count(),
    prisma.refundRequest.count({ where: { requiresHumanReview: true, humanReviewStatus: 'PENDING_REVIEW' } }),
    prisma.refundRequest.count({ where: { decisionOutcome: 'APPROVED' } }),
    prisma.refundRequest.count({ where: { decisionOutcome: 'DENIED' } }),
    prisma.refundRequest.count({ where: { decisionOutcome: 'ESCALATED' } }),
    prisma.refundRequest.findMany({
      where: { decisionOutcome: 'APPROVED', approvedAmount: { not: null } },
      select: { approvedAmount: true },
    }),
    prisma.refundRequest.findMany({
      select: { createdAt: true, decisionOutcome: true },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.auditLog.findMany({
      take: 8,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        action: true,
        details: true,
        decisionOutcome: true,
        adminName: true,
        createdAt: true,
      },
    }),
  ]);

  const totalApprovedAmount = approvedRequests.reduce(
    (sum, refund) => sum + Number(refund.approvedAmount ?? 0),
    0
  );

  const overTime = refunds.reduce<Record<string, number>>((acc, refund) => {
    const key = refund.createdAt.toISOString().slice(0, 10);
    acc[key] = (acc[key] ?? 0) + 1;
    return acc;
  }, {});

  res.status(200).json({
    stats: {
      totalCustomers,
      totalOrders,
      totalRefunds,
      pendingRefunds,
      approvedRefunds,
      deniedRefunds,
      escalatedRefunds,
      totalApprovedAmount,
    },
    charts: {
      refundStatus: [
        { status: 'APPROVED', count: approvedRefunds },
        { status: 'DENIED', count: deniedRefunds },
        { status: 'PENDING', count: pendingRefunds },
        { status: 'ESCALATED', count: escalatedRefunds },
      ],
      refundsOverTime: Object.entries(overTime).map(([date, count]) => ({ date, count })),
    },
    recentActivity: recentAudit,
  });
});

const refundListQuerySchema = z.object({
  status: z.enum(['ALL', 'APPROVED', 'DENIED', 'ESCALATED', 'PENDING']).optional(),
  search: z.string().trim().max(100).optional(),
  sort: z.enum(['NEWEST', 'OLDEST']).optional(),
});

adminRouter.get('/refunds', async (req: Request, res: Response) => {
  const parsed = refundListQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid refund filters' });
    return;
  }

  const { status = 'ALL', search = '', sort = 'NEWEST' } = parsed.data;
  const statusWhere =
    status === 'PENDING'
      ? { requiresHumanReview: true, humanReviewStatus: 'PENDING_REVIEW' as const }
      : status === 'ALL'
        ? {}
        : { decisionOutcome: status };

  const refunds = await prisma.refundRequest.findMany({
    where: {
      ...statusWhere,
      ...(search
        ? {
            OR: [
              { requestNumber: { contains: search, mode: 'insensitive' } },
              { orderId: { contains: search, mode: 'insensitive' } },
              { customer: { user: { fullName: { contains: search, mode: 'insensitive' } } } },
              { customer: { user: { email: { contains: search, mode: 'insensitive' } } } },
              { order: { orderNumber: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: sort === 'OLDEST' ? 'asc' : 'desc' },
    include: {
      customer: {
        select: {
          id: true,
          user: { select: { id: true, fullName: true, email: true } },
        },
      },
      order: { select: { id: true, orderNumber: true, orderDate: true, status: true, paymentMethod: true } },
      product: { select: { id: true, name: true, sku: true, category: true, isFinalSale: true } },
    },
  });

  res.status(200).json({ refunds });
});

adminRouter.get('/refunds/:id', async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const refund = await prisma.refundRequest.findFirst({
    where: { OR: [{ id }, { requestNumber: id }] },
    include: {
      customer: {
        select: {
          id: true,
          addressLine1: true,
          city: true,
          state: true,
          postalCode: true,
          country: true,
          phone: true,
          tier: true,
          user: {
            select: { id: true, fullName: true, email: true, phone: true, company: true, createdAt: true },
          },
        },
      },
      order: {
        select: {
          id: true,
          orderNumber: true,
          orderDate: true,
          status: true,
          subtotal: true,
          total: true,
          currency: true,
          paymentMethod: true,
          shippingAddress: true,
          items: {
            include: { product: true },
          },
        },
      },
      product: true,
      auditLogs: { orderBy: { createdAt: 'desc' } },
    },
  });

  if (!refund) {
    res.status(404).json({ error: 'Refund request not found' });
    return;
  }

  res.status(200).json({ refund });
});

const reviewSchema = z.object({
  action: z.enum(['APPROVE', 'DENY', 'REQUEST_INFO']),
  reason: z.string().trim().max(2000).optional(),
  notes: z.string().trim().max(2000).optional(),
});

adminRouter.patch('/refunds/:id/review', async (req: Request, res: Response) => {
  const parsed = reviewSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten().fieldErrors });
    return;
  }

  if (parsed.data.action === 'DENY' && (!parsed.data.reason || parsed.data.reason.length < 10)) {
    res.status(400).json({ error: 'A denial reason of at least 10 characters is required' });
    return;
  }

  if (parsed.data.action === 'REQUEST_INFO' && (!parsed.data.reason || parsed.data.reason.length < 10)) {
    res.status(400).json({ error: 'Describe the additional information requested' });
    return;
  }

  const id = String(req.params.id);
  const refund = await prisma.refundRequest.findFirst({
    where: { OR: [{ id }, { requestNumber: id }] },
    include: {
      order: true,
      orderItem: { include: { product: true } },
    },
  });

  if (!refund) {
    res.status(404).json({ error: 'Refund request not found' });
    return;
  }

  if (refund.humanReviewStatus === 'REVIEWED') {
    res.status(409).json({ error: 'This refund has already received a final human decision' });
    return;
  }

  if (!refund.requiresHumanReview) {
    res.status(409).json({ error: 'Human review is not required or has already been resolved for this request' });
    return;
  }

  const previousOutcome = refund.decisionOutcome;
  const previousReviewStatus = refund.humanReviewStatus;
  const adminName = req.user!.fullName;

  if (parsed.data.action === 'REQUEST_INFO') {
    const updated = await prisma.$transaction(async (tx) => {
      const record = await tx.refundRequest.update({
        where: { id: refund.id },
        data: {
          adminNotes: parsed.data.notes
            ? `${parsed.data.notes}\nAdditional information requested: ${parsed.data.reason}`
            : `Additional information requested: ${parsed.data.reason}`,
        },
      });
      await tx.auditLog.create({
        data: {
          refundRequestId: refund.id,
          customerId: refund.customerId,
          action: 'ADMIN_REQUESTED_ADDITIONAL_INFORMATION',
          decisionOutcome: previousOutcome,
          policyRulesTriggered: refund.policyRulesTriggered,
          details: parsed.data.reason,
          adminId: req.user!.id,
          adminName,
          previousOutcome,
          newOutcome: previousOutcome,
          previousReviewStatus,
          newReviewStatus: previousReviewStatus,
          adminNotes: parsed.data.notes ?? null,
        },
      });
      return record;
    });
    res.status(200).json({ refund: updated });
    return;
  }

  if (parsed.data.action === 'APPROVE') {
    const policyResult = evaluateRefundPolicy({
      orderDate: refund.order.orderDate,
      orderStatus: refund.order.status,
      productCategory: refund.orderItem.product.category,
      isFinalSale: refund.orderItem.product.isFinalSale,
      requestedAmount: Number(refund.requestedAmount),
      reason: refund.reason,
      explanation: refund.explanation,
    });
    if (policyResult.decisionOutcome === 'DENIED') {
      res.status(409).json({
        error: 'This request cannot be approved because the deterministic policy denies it.',
        policyRulesTriggered: policyResult.policyRulesTriggered,
      });
      return;
    }
  }

  const approved = parsed.data.action === 'APPROVE';
  const newOutcome = approved ? 'APPROVED' as const : 'DENIED' as const;
  const reviewReason = approved
    ? 'Human specialist approved the escalated refund after review.'
    : parsed.data.reason!;
  const approvedAmount = approved ? Number(refund.requestedAmount) : null;

  const updated = await prisma.$transaction(async (tx) => {
    const record = await tx.refundRequest.update({
      where: { id: refund.id },
      data: {
        decisionOutcome: newOutcome,
        decisionExplanation: reviewReason,
        approvedAmount,
        requiresHumanReview: false,
        humanReviewStatus: 'REVIEWED',
        reviewedById: req.user!.id,
        reviewedByName: adminName,
        reviewedAt: new Date(),
        adminNotes: parsed.data.notes ?? null,
      },
    });
    await tx.auditLog.create({
      data: {
        refundRequestId: refund.id,
        customerId: refund.customerId,
        action: approved ? 'ADMIN_APPROVED_REFUND' : 'ADMIN_DENIED_REFUND',
        decisionOutcome: newOutcome,
        policyRulesTriggered: refund.policyRulesTriggered,
        details: reviewReason,
        adminId: req.user!.id,
        adminName,
        previousOutcome,
        newOutcome,
        previousReviewStatus,
        newReviewStatus: 'REVIEWED',
        adminNotes: parsed.data.notes ?? null,
      },
    });
    return record;
  });

  res.status(200).json({ refund: updated });
});

const customerListQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
});

adminRouter.get('/customers', async (req: Request, res: Response) => {
  const parsed = customerListQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid customer filters' });
    return;
  }
  const search = parsed.data.search ?? '';
  const customers = await prisma.customer.findMany({
    where: search
      ? {
          OR: [
            { user: { fullName: { contains: search, mode: 'insensitive' } } },
            { user: { email: { contains: search, mode: 'insensitive' } } },
          ],
        }
      : {},
    orderBy: { createdAt: 'desc' },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          fullName: true,
          phone: true,
          company: true,
          role: true,
          createdAt: true,
        },
      },
      _count: { select: { orders: true, refundRequests: true } },
    },
  });
  res.status(200).json({ customers });
});

adminRouter.get('/customers/:id', async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const customer = await prisma.customer.findFirst({
    where: { OR: [{ id }, { userId: id }, { user: { email: id } }] },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          fullName: true,
          phone: true,
          company: true,
          location: true,
          tier: true,
          role: true,
          createdAt: true,
        },
      },
      orders: {
        orderBy: { orderDate: 'desc' },
        include: { items: { include: { product: true } } },
      },
      refundRequests: {
        orderBy: { createdAt: 'desc' },
        include: { order: true, product: true, auditLogs: { orderBy: { createdAt: 'desc' }, take: 5 } },
      },
    },
  });
  if (!customer) {
    res.status(404).json({ error: 'Customer not found' });
    return;
  }
  res.status(200).json({ customer });
});

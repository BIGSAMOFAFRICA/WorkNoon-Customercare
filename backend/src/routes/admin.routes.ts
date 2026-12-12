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
    totalRequested,
    totalApproved,
    refunds,
    recentAudit,
  ] = await Promise.all([
    prisma.user.count({ where: { role: 'CUSTOMER' } }),
    prisma.order.count(),
    prisma.refundRequest.count(),
    prisma.refundRequest.count({
      where: {
        decisionOutcome: 'PENDING_REVIEW',
        requiresHumanReview: true,
        humanReviewStatus: 'PENDING_REVIEW',
      },
    }),
    prisma.refundRequest.count({ where: { decisionOutcome: 'APPROVED' } }),
    prisma.refundRequest.count({ where: { decisionOutcome: 'DENIED' } }),
    prisma.refundRequest.count({
      where: { decisionOutcome: 'ESCALATED', humanReviewStatus: 'PENDING_REVIEW' },
    }),
    prisma.refundRequest.aggregate({ _sum: { requestedAmount: true } }),
    prisma.refundRequest.aggregate({
      where: { decisionOutcome: 'APPROVED' },
      _sum: { approvedAmount: true },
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
      totalRequestedAmount: Number(totalRequested._sum.requestedAmount ?? 0),
      totalApprovedAmount: Number(totalApproved._sum.approvedAmount ?? 0),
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
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

adminRouter.get('/refunds', async (req: Request, res: Response) => {
  const parsed = refundListQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid refund filters' });
    return;
  }

  const { status = 'ALL', search = '', sort = 'NEWEST', page, pageSize } = parsed.data;
  const statusWhere =
    status === 'PENDING'
      ? {
          decisionOutcome: 'PENDING_REVIEW' as const,
          requiresHumanReview: true,
          humanReviewStatus: 'PENDING_REVIEW' as const,
        }
      : status === 'ALL'
        ? {}
        : status === 'ESCALATED'
          ? {
              decisionOutcome: 'ESCALATED' as const,
              humanReviewStatus: 'PENDING_REVIEW' as const,
            }
          : { decisionOutcome: status };

  const where = {
    ...statusWhere,
    ...(search
      ? {
          OR: [
            { requestNumber: { contains: search, mode: 'insensitive' as const } },
            { orderId: { contains: search, mode: 'insensitive' as const } },
            { customer: { user: { fullName: { contains: search, mode: 'insensitive' as const } } } },
            { customer: { user: { email: { contains: search, mode: 'insensitive' as const } } } },
            { order: { orderNumber: { contains: search, mode: 'insensitive' as const } } },
          ],
        }
      : {}),
  };
  const [refunds, total] = await Promise.all([
    prisma.refundRequest.findMany({
      where,
      orderBy: { createdAt: sort === 'OLDEST' ? 'asc' : 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        customer: {
          select: {
            id: true,
            user: { select: { id: true, fullName: true, email: true } },
          },
        },
        order: { select: { id: true, orderNumber: true, orderDate: true, status: true, paymentMethod: true } },
        product: {
          select: {
            id: true,
            name: true,
            sku: true,
            category: true,
            description: true,
            price: true,
            isFinalSale: true,
          },
        },
      },
    }),
    prisma.refundRequest.count({ where }),
  ]);

  res.status(200).json({
    refunds,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  });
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
  action: z.enum(['APPROVE', 'DENY', 'ESCALATE', 'REQUEST_INFO']),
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

  if (
    (parsed.data.action === 'REQUEST_INFO' || parsed.data.action === 'ESCALATE') &&
    (!parsed.data.reason || parsed.data.reason.length < 10)
  ) {
    res.status(400).json({
      error:
        parsed.data.action === 'REQUEST_INFO'
          ? 'Describe the additional information requested'
          : 'A reason of at least 10 characters is required to escalate this request',
    });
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

  if (
    !refund.requiresHumanReview ||
    !['PENDING_REVIEW', 'ESCALATED'].includes(refund.decisionOutcome)
  ) {
    res.status(409).json({ error: 'Human review is not required or has already been resolved for this request' });
    return;
  }

  const previousOutcome = refund.decisionOutcome;
  const previousReviewStatus = refund.humanReviewStatus;
  const adminName = req.user!.fullName;

  if (parsed.data.action === 'REQUEST_INFO' || parsed.data.action === 'ESCALATE') {
    const action = parsed.data.action;
    const newOutcome = 'ESCALATED' as const;
    const actionName =
      action === 'REQUEST_INFO'
        ? 'ADMIN_REQUESTED_ADDITIONAL_INFORMATION'
        : 'ADMIN_ESCALATED_REFUND';
    const notificationType =
      action === 'REQUEST_INFO' ? 'REFUND_INFO_REQUESTED' : 'REFUND_ESCALATED';
    const notificationTitle =
      action === 'REQUEST_INFO' ? 'More information needed' : 'Refund under further review';
    const notificationMessage =
      action === 'REQUEST_INFO'
        ? `An administrator requested more information for ${refund.requestNumber}: ${parsed.data.reason}`
        : `Your refund request ${refund.requestNumber} has been escalated for further human review.`;
    const adminNote = [
      refund.adminNotes,
      parsed.data.notes,
      action === 'REQUEST_INFO'
        ? `Additional information requested: ${parsed.data.reason}`
        : `Escalation reason: ${parsed.data.reason}`,
    ]
      .filter(Boolean)
      .join('\n');
    const updated = await prisma.$transaction(async (tx) => {
      const changed = await tx.refundRequest.updateMany({
        where: {
          id: refund.id,
          decisionOutcome: { in: ['PENDING_REVIEW', 'ESCALATED'] },
          requiresHumanReview: true,
          humanReviewStatus: 'PENDING_REVIEW',
        },
        data: {
          decisionOutcome: newOutcome,
          decisionExplanation:
            action === 'REQUEST_INFO'
              ? `Additional information requested by an administrator: ${parsed.data.reason}`
              : `Administrator escalated the request for further review: ${parsed.data.reason}`,
          adminNotes: adminNote,
        },
      });
      if (changed.count === 0) return null;
      const record = await tx.refundRequest.findUniqueOrThrow({
        where: { id: refund.id },
      });
      await tx.auditLog.create({
        data: {
          refundRequestId: refund.id,
          customerId: refund.customerId,
          action: actionName,
          decisionOutcome: newOutcome,
          policyRulesTriggered: refund.policyRulesTriggered,
          details: parsed.data.reason,
          adminId: req.user!.id,
          adminName,
          previousOutcome,
          newOutcome,
          previousReviewStatus,
          newReviewStatus: previousReviewStatus,
          adminNotes: adminNote,
        },
      });
      await tx.notification.create({
        data: {
          customerId: refund.customerId,
          refundRequestId: refund.id,
          type: notificationType,
          title: notificationTitle,
          message: notificationMessage,
        },
      });
      return record;
    });
    if (!updated) {
      res.status(409).json({ error: 'This refund has already changed and must be reloaded' });
      return;
    }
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
    ? parsed.data.reason?.trim() || 'Approved by an authorized administrator after review.'
    : parsed.data.reason!;
  const approvedAmount = approved ? Number(refund.requestedAmount) : null;

  const updated = await prisma.$transaction(async (tx) => {
    const changed = await tx.refundRequest.updateMany({
      where: {
        id: refund.id,
        decisionOutcome: { in: ['PENDING_REVIEW', 'ESCALATED'] },
        requiresHumanReview: true,
        humanReviewStatus: 'PENDING_REVIEW',
      },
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
    if (changed.count === 0) return null;
    const record = await tx.refundRequest.findUniqueOrThrow({
      where: { id: refund.id },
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
    await tx.notification.create({
      data: {
        customerId: refund.customerId,
        refundRequestId: refund.id,
        type: approved ? 'REFUND_APPROVED' : 'REFUND_REJECTED',
        title: approved ? 'Refund request approved' : 'Refund request rejected',
        message: approved
          ? `Your refund request ${refund.requestNumber} was approved for $${approvedAmount!.toFixed(2)}. No payment transfer has been initiated.`
          : `Your refund request ${refund.requestNumber} was rejected. Reason: ${reviewReason}`,
      },
    });
    return record;
  });

  if (!updated) {
    res.status(409).json({ error: 'This refund has already changed and must be reloaded' });
    return;
  }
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
  const refundCounts = customer.refundRequests.reduce<Record<string, number>>(
    (counts, refund) => {
      counts[refund.decisionOutcome] = (counts[refund.decisionOutcome] ?? 0) + 1;
      return counts;
    },
    {
      PENDING_REVIEW: 0,
      ESCALATED: 0,
      APPROVED: 0,
      DENIED: 0,
    }
  );
  res.status(200).json({ customer, refundCounts });
});

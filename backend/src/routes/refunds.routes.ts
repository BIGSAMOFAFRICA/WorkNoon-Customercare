import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.ts';
import { requireAuth, requireRole } from '../middleware/auth.ts';
import { evaluateRefundPolicy } from '../services/refundPolicy.ts';
import { analyseRefundWithGemini } from '../services/refundAiAnalysis.ts';

export const refundsRouter = Router();

refundsRouter.use(requireAuth, requireRole('CUSTOMER'));

const createRefundSchema = z.object({
  orderId: z.string().trim().min(1, 'Order is required'),
  orderItemId: z.string().trim().min(1, 'Order item is required'),
  reason: z.enum([
    'DAMAGED_ITEM',
    'WRONG_ITEM',
    'NEVER_ARRIVED',
    'DUPLICATE_CHARGE',
    'SUBSCRIPTION_CANCEL',
    'QUALITY_ISSUE',
    'OTHER',
  ]),
  explanation: z
    .string()
    .trim()
    .min(10, 'Please provide at least 10 characters explaining the issue')
    .max(2000, 'Explanation must not exceed 2000 characters'),
});

async function runRefundAiAnalysis(params: {
  refundId: string;
  customerId: string;
  customerName: string;
  reason: z.infer<typeof createRefundSchema>['reason'];
  explanation: string;
  orderNumber: string;
  orderDate: Date;
  orderStatus: 'PENDING' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';
  productName: string;
  productSku: string;
  productCategory: string;
  isFinalSale: boolean;
  requestedAmount: number;
}) {
  try {
    await prisma.refundRequest.update({
      where: { id: params.refundId },
      data: { aiAnalysisStatus: 'ANALYSING' },
    });

    const analysis = await analyseRefundWithGemini({
      customerName: params.customerName,
      reason: params.reason,
      explanation: params.explanation,
      orderNumber: params.orderNumber,
      orderDate: params.orderDate.toISOString(),
      orderStatus: params.orderStatus,
      productName: params.productName,
      productSku: params.productSku,
      productCategory: params.productCategory,
      isFinalSale: params.isFinalSale,
      requestedAmount: params.requestedAmount,
    });

    await prisma.refundRequest.update({
      where: { id: params.refundId },
      data: { aiAnalysisStatus: 'EXTRACTING' },
    });

    await prisma.$transaction([
      prisma.refundRequest.update({
        where: { id: params.refundId },
        data: {
          aiAnalysisStatus: 'AVAILABLE',
          aiAnalyzedAt: new Date(),
          aiSummary: analysis.summary,
          aiDetectedIssue: analysis.detected_issue,
          aiExtractedDetails: analysis.extracted_details,
          aiMissingInformation: analysis.missing_information,
          aiRiskFlags: analysis.risk_flags,
          aiRecommendation: analysis.recommendation,
          aiExplanation: analysis.explanation,
          aiProductSummary: analysis.product_summary ?? analysis.summary,
          aiComplaintSummary: analysis.complaint_summary ?? analysis.summary,
          aiEligibilityObservations: analysis.eligibility_observations ?? [],
        },
      }),
      prisma.auditLog.create({
        data: {
          refundRequestId: params.refundId,
          customerId: params.customerId,
          action: 'GEMINI_REFUND_ANALYSIS_AVAILABLE',
          policyRulesTriggered: [],
          details: `Advisory recommendation: ${analysis.recommendation}. Deterministic policy outcome is unchanged.`,
        },
      }),
    ]);
  } catch (error) {
    console.error('Refund Gemini analysis failed:', error);
    await prisma.$transaction([
      prisma.refundRequest.update({
        where: { id: params.refundId },
        data: {
          aiAnalysisStatus: 'FAILED',
          aiAnalyzedAt: new Date(),
          aiSummary: null,
          aiDetectedIssue: null,
          aiRecommendation: null,
          aiExplanation:
            'Gemini AI analysis is unavailable. The deterministic refund policy result remains final.',
        },
      }),
      prisma.auditLog.create({
        data: {
          refundRequestId: params.refundId,
          customerId: params.customerId,
          action: 'GEMINI_REFUND_ANALYSIS_FAILED',
          policyRulesTriggered: [],
          details: 'Gemini unavailable or returned invalid analysis. Deterministic policy evaluation completed.',
        },
      }),
    ]);
  }
}

// POST /api/refunds — Submit & deterministically evaluate a refund request
refundsRouter.post('/', async (req: Request, res: Response) => {
  try {
    const parsed = createRefundSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Validation failed',
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const { orderId, orderItemId, reason, explanation } = parsed.data;

    const customer = await prisma.customer.findUnique({
      where: { userId: req.user!.id },
      select: { id: true },
    });

    if (!customer) {
      res.status(404).json({ error: 'Customer profile not found' });
      return;
    }

    const order = await prisma.order.findFirst({
      where: {
        OR: [{ id: orderId }, { orderNumber: orderId }],
      },
      include: {
        items: {
          include: {
            product: true,
          },
        },
      },
    });

    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }

    // Never trust customer IDs or order ownership from the frontend
    if (order.customerId !== customer.id) {
      res.status(403).json({
        error: 'Access denied: you can only request refunds for your own orders',
      });
      return;
    }

    const orderItem = order.items.find((item) => item.id === orderItemId);
    if (!orderItem) {
      res.status(404).json({
        error: 'Selected product item does not belong to this order',
      });
      return;
    }

    // Prevent duplicate refund submissions for the same order item
    const existingRefund = await prisma.refundRequest.findUnique({
      where: {
        orderId_orderItemId: {
          orderId: order.id,
          orderItemId: orderItem.id,
        },
      },
      select: { id: true, requestNumber: true },
    });

    if (existingRefund) {
      res.status(409).json({
        error: `A refund request (${existingRefund.requestNumber}) already exists for this item.`,
      });
      return;
    }

    // Always calculate eligible refund amount from trusted database records
    const trustedAmount = Number(orderItem.lineTotal);

    const policyResult = evaluateRefundPolicy({
      orderDate: order.orderDate,
      orderStatus: order.status,
      productCategory: orderItem.product.category,
      isFinalSale: orderItem.product.isFinalSale,
      requestedAmount: trustedAmount,
      reason,
      explanation,
    });

    const requestNumber = `RF-2026-${Math.floor(1000 + Math.random() * 9000)}`;

    const createdRefund = await prisma.$transaction(async (tx) => {
      const refund = await tx.refundRequest.create({
        data: {
          requestNumber,
          customerId: customer.id,
          orderId: order.id,
          orderItemId: orderItem.id,
          productId: orderItem.product.id,
          reason,
          explanation,
          requestedAmount: trustedAmount,
          approvedAmount: null,
          decisionOutcome:
            policyResult.decisionOutcome === 'ESCALATED'
              ? 'ESCALATED'
              : 'PENDING_REVIEW',
          decisionExplanation: 'Awaiting administrator review. The deterministic policy assessment is available for the human reviewer.',
          policyRulesTriggered: policyResult.policyRulesTriggered,
          requiresHumanReview: true,
          humanReviewStatus: 'PENDING_REVIEW',
          policyDecisionOutcome: policyResult.decisionOutcome,
          policyDecisionExplanation: policyResult.decisionExplanation,
        },
        include: {
          order: { select: { orderNumber: true, orderDate: true, paymentMethod: true } },
          product: { select: { name: true, sku: true, category: true, isFinalSale: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          refundRequestId: refund.id,
          customerId: customer.id,
          action: 'REFUND_SUBMITTED_AND_EVALUATED',
          decisionOutcome: policyResult.decisionOutcome,
          policyRulesTriggered: policyResult.policyRulesTriggered,
          details: `Order ${order.orderNumber}, Item ${orderItem.product.sku}, Amount $${trustedAmount.toFixed(2)}`,
        },
      });
      await tx.notification.create({
        data: {
          customerId: customer.id,
          refundRequestId: refund.id,
          type: 'REFUND_SUBMITTED',
          title: 'Refund request received',
          message: `Your request ${requestNumber} has been received and is awaiting a human administrator's decision.`,
        },
      });

      return refund;
    });

    void runRefundAiAnalysis({
      refundId: createdRefund.id,
      customerId: customer.id,
      customerName: req.user!.fullName,
      reason,
      explanation,
      orderNumber: order.orderNumber,
      orderDate: order.orderDate,
      orderStatus: order.status,
      productName: orderItem.product.name,
      productSku: orderItem.product.sku,
      productCategory: orderItem.product.category,
      isFinalSale: orderItem.product.isFinalSale,
      requestedAmount: trustedAmount,
    });

    res.status(201).json({ refund: createdRefund });
  } catch (error) {
    console.error('POST /api/refunds error:', error);
    res.status(500).json({ error: 'Unable to submit refund request' });
  }
});

// GET /api/refunds/me — Authenticated customer's refund requests
refundsRouter.get('/me', async (req: Request, res: Response) => {
  try {
    const customer = await prisma.customer.findUnique({
      where: { userId: req.user!.id },
      select: { id: true },
    });

    if (!customer) {
      res.status(200).json({ refunds: [] });
      return;
    }

    const refunds = await prisma.refundRequest.findMany({
      where: { customerId: customer.id },
      orderBy: { createdAt: 'desc' },
      include: {
        order: { select: { orderNumber: true, orderDate: true, paymentMethod: true } },
        product: { select: { name: true, sku: true, category: true, isFinalSale: true } },
      },
    });

    res.status(200).json({ refunds });
  } catch (error) {
    console.error('GET /api/refunds/me error:', error);
    res.status(500).json({ error: 'Unable to load refund requests' });
  }
});

// GET /api/refunds/:id — Single refund request with ownership check
refundsRouter.get('/:id', async (req: Request, res: Response) => {
  try {
    const idParam = String(req.params.id || '').trim();
    const customer = await prisma.customer.findUnique({
      where: { userId: req.user!.id },
      select: { id: true },
    });

    if (!customer) {
      res.status(404).json({ error: 'Customer profile not found' });
      return;
    }

    const refund = await prisma.refundRequest.findFirst({
      where: {
        OR: [{ id: idParam }, { requestNumber: idParam }],
      },
      include: {
        order: { select: { orderNumber: true, orderDate: true, paymentMethod: true } },
        product: { select: { name: true, sku: true, category: true, isFinalSale: true } },
      },
    });

    if (!refund) {
      res.status(404).json({ error: 'Refund request not found' });
      return;
    }

    if (refund.customerId !== customer.id) {
      res.status(403).json({
        error: 'Access denied: you do not have permission to view this refund request',
      });
      return;
    }

    res.status(200).json({ refund });
  } catch (error) {
    console.error('GET /api/refunds/:id error:', error);
    res.status(500).json({ error: 'Unable to load refund request' });
  }
});

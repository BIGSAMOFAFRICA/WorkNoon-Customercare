import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.ts';
import { requireAuth, requireRole } from '../middleware/auth.ts';
import { chatRateLimiter } from '../middleware/rateLimit.ts';
import { generateGeminiReply } from '../services/geminiChat.ts';

export const chatRouter = Router();

chatRouter.use(requireAuth, requireRole('CUSTOMER'), chatRateLimiter);

const messageSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, 'Message is required')
    .max(2000, 'Message must not exceed 2000 characters'),
});

async function getOwnedCustomer(req: Request) {
  return prisma.customer.findUnique({
    where: { userId: req.user!.id },
  });
}

async function findOwnedConversation(conversationId: string, customerId: string) {
  return prisma.chatConversation.findFirst({
    where: { id: conversationId, customerId },
  });
}

chatRouter.get('/conversations', async (req: Request, res: Response) => {
  const customer = await getOwnedCustomer(req);
  if (!customer) {
    res.status(404).json({ error: 'Customer profile not found' });
    return;
  }

  const conversations = await prisma.chatConversation.findMany({
    where: { customerId: customer.id },
    orderBy: { updatedAt: 'desc' },
    select: {
      id: true,
      title: true,
      createdAt: true,
      updatedAt: true,
      messages: {
        orderBy: { createdAt: 'asc' },
        select: { id: true, role: true, content: true, createdAt: true },
      },
    },
  });

  res.status(200).json({ conversations });
});

chatRouter.post('/conversations', async (req: Request, res: Response) => {
  const customer = await getOwnedCustomer(req);
  if (!customer) {
    res.status(404).json({ error: 'Customer profile not found' });
    return;
  }

  const conversation = await prisma.chatConversation.create({
    data: {
      customerId: customer.id,
      title: 'Customer support',
    },
    include: {
      messages: {
        orderBy: { createdAt: 'asc' },
      },
    },
  });

  res.status(201).json({ conversation });
});

chatRouter.get('/conversations/:id', async (req: Request, res: Response) => {
  const customer = await getOwnedCustomer(req);
  if (!customer) {
    res.status(404).json({ error: 'Customer profile not found' });
    return;
  }

  const conversation = await prisma.chatConversation.findFirst({
    where: { id: String(req.params.id), customerId: customer.id },
    include: {
      messages: { orderBy: { createdAt: 'asc' } },
    },
  });

  if (!conversation) {
    res.status(404).json({ error: 'Conversation not found' });
    return;
  }

  res.status(200).json({ conversation });
});

chatRouter.post('/conversations/:id/messages', async (req: Request, res: Response) => {
  const parsed = messageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Validation failed',
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const customer = await getOwnedCustomer(req);
  if (!customer) {
    res.status(404).json({ error: 'Customer profile not found' });
    return;
  }

  const conversationId = String(req.params.id);
  const conversation = await findOwnedConversation(conversationId, customer.id);
  if (!conversation) {
    res.status(404).json({ error: 'Conversation not found' });
    return;
  }

  const [orders, refunds, recentMessages] = await Promise.all([
    prisma.order.findMany({
      where: { customerId: customer.id },
      orderBy: { orderDate: 'desc' },
      take: 20,
      include: { items: { include: { product: { select: { name: true, sku: true } } } } },
    }),
    prisma.refundRequest.findMany({
      where: { customerId: customer.id },
      orderBy: { createdAt: 'desc' },
      take: 20,
    }),
    prisma.chatMessage.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'asc' },
      take: 30,
    }),
  ]);

  const userMessage = await prisma.chatMessage.create({
    data: {
      conversationId,
      role: 'USER',
      content: parsed.data.message,
    },
  });

  let reply: string;
  try {
    reply = await generateGeminiReply(
      parsed.data.message,
      recentMessages.map((message) => ({
        role: message.role,
        content: message.content,
      })),
      {
        customerName: req.user!.fullName,
        tier: req.user!.tier,
        orders: orders.map((order) => ({
          orderNumber: order.orderNumber,
          orderDate: order.orderDate,
          status: order.status,
          total: order.total,
          items: order.items.map((item) => ({
            name: item.product.name,
            sku: item.product.sku,
          })),
        })),
        refunds: refunds.map((refund) => ({
          requestNumber: refund.requestNumber,
          status: refund.decisionOutcome,
          explanation: refund.explanation,
          requestedAmount: refund.requestedAmount,
          decisionExplanation: refund.decisionExplanation,
        })),
      }
    );
  } catch (error) {
    console.error('Gemini chat response failed:', error);
    res.status(503).json({
      error: 'Gemini is temporarily unavailable. Your message was saved. Please retry shortly.',
    });
    return;
  }

  const assistantMessage = await prisma.chatMessage.create({
    data: {
      conversationId,
      role: 'ASSISTANT',
      content: reply,
    },
  });

  await prisma.chatConversation.update({
    where: { id: conversationId },
    data: {
      updatedAt: new Date(),
      title:
        conversation.title === 'Customer support'
          ? parsed.data.message.slice(0, 48)
          : conversation.title,
    },
  });

  res.status(200).json({
    userMessage,
    assistantMessage,
  });
});

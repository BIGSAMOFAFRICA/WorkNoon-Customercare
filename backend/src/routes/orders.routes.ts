import { Router, type Request, type Response } from 'express';
import { prisma } from '../lib/prisma.ts';
import { requireAuth, requireRole } from '../middleware/auth.ts';

export const ordersRouter = Router();

ordersRouter.use(requireAuth, requireRole('CUSTOMER'));

// GET /api/orders/:id — Single order detail with strict ownership verification
ordersRouter.get('/:id', async (req: Request, res: Response) => {
  try {
    const orderIdParam = String(req.params.id || '').trim();
    if (!orderIdParam) {
      res.status(400).json({ error: 'Order ID is required' });
      return;
    }

    const order = await prisma.order.findFirst({
      where: {
        OR: [{ id: orderIdParam }, { orderNumber: orderIdParam }],
      },
      include: {
        customer: {
          select: {
            userId: true,
          },
        },
        items: {
          include: {
            product: {
              select: {
                id: true,
                sku: true,
                name: true,
                description: true,
                category: true,
                price: true,
                isFinalSale: true,
              },
            },
          },
        },
      },
    });

    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }

    // Strict ownership check: derive identity from req.user.id, never from request
    if (order.customer.userId !== req.user!.id) {
      res.status(403).json({
        error: 'Access denied: you do not have permission to view this order',
      });
      return;
    }

    const { customer: _owner, ...safeOrder } = order;
    res.status(200).json({ order: safeOrder });
  } catch (error) {
    console.error('GET /api/orders/:id error:', error);
    res.status(500).json({ error: 'Unable to load order details' });
  }
});

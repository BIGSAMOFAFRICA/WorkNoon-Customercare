import { Router, type Request, type Response } from 'express';
import { prisma } from '../lib/prisma.ts';
import { requireAuth, requireRole } from '../middleware/auth.ts';

export const customersRouter = Router();

// All /api/customers/* endpoints require authenticated CUSTOMER role
customersRouter.use(requireAuth, requireRole('CUSTOMER'));

// GET /api/customers/me — Authenticated customer profile
customersRouter.get('/me', async (req: Request, res: Response) => {
  try {
    const customer = await prisma.customer.findUnique({
      where: { userId: req.user!.id },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            fullName: true,
            role: true,
            createdAt: true,
          },
        },
      },
    });

    if (!customer) {
      res.status(404).json({ error: 'Customer profile not found' });
      return;
    }

    res.status(200).json({ customer });
  } catch (error) {
    console.error('GET /api/customers/me error:', error);
    res.status(500).json({ error: 'Unable to load customer profile' });
  }
});

// GET /api/customers/me/orders — Authenticated customer's order history
customersRouter.get('/me/orders', async (req: Request, res: Response) => {
  try {
    const customer = await prisma.customer.findUnique({
      where: { userId: req.user!.id },
      select: { id: true },
    });

    if (!customer) {
      res.status(200).json({ orders: [] });
      return;
    }

    const orders = await prisma.order.findMany({
      where: { customerId: customer.id },
      orderBy: { orderDate: 'desc' },
      include: {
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

    res.status(200).json({ orders });
  } catch (error) {
    console.error('GET /api/customers/me/orders error:', error);
    res.status(500).json({ error: 'Unable to load order history' });
  }
});

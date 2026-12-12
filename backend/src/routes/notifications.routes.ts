import { Router, type Request, type Response } from 'express';
import { prisma } from '../lib/prisma.ts';
import { requireAuth, requireRole } from '../middleware/auth.ts';

export const notificationsRouter = Router();

notificationsRouter.use(requireAuth, requireRole('CUSTOMER'));

async function getCustomerId(req: Request) {
  const customer = await prisma.customer.findUnique({
    where: { userId: req.user!.id },
    select: { id: true },
  });
  return customer?.id ?? null;
}

notificationsRouter.get('/me', async (req: Request, res: Response) => {
  const customerId = await getCustomerId(req);
  if (!customerId) {
    res.status(404).json({ error: 'Customer profile not found' });
    return;
  }

  const [unreadCount, notifications] = await Promise.all([
    prisma.notification.count({ where: { customerId, readAt: null } }),
    prisma.notification.findMany({
      where: { customerId },
      orderBy: { createdAt: 'desc' },
      take: 30,
      select: {
        id: true,
        type: true,
        title: true,
        message: true,
        readAt: true,
        createdAt: true,
        refundRequest: {
          select: { requestNumber: true },
        },
      },
    }),
  ]);

  res.status(200).json({ unreadCount, notifications });
});

notificationsRouter.patch('/:id/read', async (req: Request, res: Response) => {
  const customerId = await getCustomerId(req);
  if (!customerId) {
    res.status(404).json({ error: 'Customer profile not found' });
    return;
  }

  const id = String(req.params.id);
  const result = await prisma.notification.updateMany({
    where: { id, customerId, readAt: null },
    data: { readAt: new Date() },
  });
  if (result.count === 0) {
    const ownedNotification = await prisma.notification.findFirst({
      where: { id, customerId },
      select: { id: true },
    });
    if (!ownedNotification) {
      res.status(404).json({ error: 'Notification not found' });
      return;
    }
  }

  const notification = await prisma.notification.findFirst({
    where: { id, customerId },
    select: { id: true, readAt: true },
  });
  res.status(200).json({ notification });
});

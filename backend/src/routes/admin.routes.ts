import { Router, type Request, type Response } from 'express';
import { prisma } from '../lib/prisma.ts';
import { requireAuth, requireRole } from '../middleware/auth.ts';

export const adminRouter = Router();

// All admin routes require authenticated ADMIN role
adminRouter.use(requireAuth, requireRole('ADMIN'));

adminRouter.get('/dashboard', async (req: Request, res: Response) => {
  const [customerCount, adminCount] = await Promise.all([
    prisma.user.count({ where: { role: 'CUSTOMER' } }),
    prisma.user.count({ where: { role: 'ADMIN' } }),
  ]);

  res.status(200).json({
    admin: req.user,
    metrics: {
      totalCustomers: customerCount,
      totalAdmins: adminCount,
      systemStatus: 'operational',
    },
  });
});

import { Router, type Request, type Response } from 'express';
import { prisma } from '../lib/prisma.ts';
import {
  ensureOwnCustomerParam,
  requireAuth,
  requireRole,
} from '../middleware/auth.ts';
import { updateProfileSchema } from '../validators/auth.validators.ts';

export const customerRouter = Router();

// All customer routes require authenticated CUSTOMER role
customerRouter.use(requireAuth, requireRole('CUSTOMER'));

// Derive customer identity strictly from req.user.id (never from body/query)
customerRouter.get('/profile', (req: Request, res: Response) => {
  res.status(200).json({ profile: req.user });
});

customerRouter.patch('/profile', async (req: Request, res: Response) => {
  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Validation failed',
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const updated = await prisma.user.update({
    where: { id: req.user!.id },
    data: parsed.data,
    select: {
      id: true,
      email: true,
      fullName: true,
      company: true,
      phone: true,
      location: true,
      tier: true,
      defaultPayoutMethod: true,
      backupPayoutMethod: true,
      role: true,
      createdAt: true,
    },
  });

  res.status(200).json({ profile: updated });
});

// Example ownership-protected parameterized route to enforce cross-customer isolation
customerRouter.get(
  '/:customerId/summary',
  ensureOwnCustomerParam('customerId'),
  (req: Request, res: Response) => {
    res.status(200).json({
      customerId: req.user!.id,
      fullName: req.user!.fullName,
      tier: req.user!.tier,
    });
  }
);

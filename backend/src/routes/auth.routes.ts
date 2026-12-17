import { Router, type Request, type Response } from 'express';
import { prisma } from '../lib/prisma.ts';
import { requireAuth } from '../middleware/auth.ts';
import { authRateLimiter } from '../middleware/rateLimit.ts';
import {
  clearAuthCookie,
  setAuthCookie,
  signAuthToken,
} from '../utils/jwt.ts';
import { hashPassword, verifyPassword } from '../utils/password.ts';
import { loginSchema, registerSchema } from '../validators/auth.validators.ts';

export const authRouter = Router();

const SAFE_USER_SELECT = {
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
} as const;

// POST /api/auth/register — Customer Registration
authRouter.post('/register', authRateLimiter, async (req: Request, res: Response) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Validation failed',
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const { fullName, email, company, phone, password } = parsed.data;

    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existing) {
      res.status(409).json({
        error: 'An account with this email address already exists',
      });
      return;
    }

    const passwordHash = await hashPassword(password);

    // Always force role to CUSTOMER on public registration and create linked Customer profile
    const user = await prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: {
          email,
          passwordHash,
          fullName,
          company: company || null,
          phone: phone || null,
          role: 'CUSTOMER',
          tier: 'Worknoon Standard',
        },
        select: SAFE_USER_SELECT,
      });

      await tx.customer.create({
        data: {
          userId: createdUser.id,
          addressLine1: 'Address not provided',
          city: 'San Francisco',
          state: 'CA',
          postalCode: '94105',
          country: 'USA',
          phone: phone || null,
          company: company || null,
          tier: 'Worknoon Standard',
        },
      });

      return createdUser;
    });

    const token = signAuthToken({ sub: user.id, role: user.role });
    setAuthCookie(res, token, user.role);

    res.status(201).json({ user });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'Unable to complete registration' });
  }
});

// POST /api/auth/login — Customer Login
authRouter.post('/login', authRateLimiter, async (req: Request, res: Response) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Please provide a valid email and password',
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const { email, password } = parsed.data;

    const userRecord = await prisma.user.findUnique({
      where: { email },
    });

    if (!userRecord || userRecord.role !== 'CUSTOMER') {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const isValid = await verifyPassword(password, userRecord.passwordHash);
    if (!isValid) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const token = signAuthToken({ sub: userRecord.id, role: userRecord.role });
    setAuthCookie(res, token, userRecord.role);

    const { passwordHash: _ignored, isDemoAccount: _demo, updatedAt: _u, ...safeUser } =
      userRecord;

    res.status(200).json({ user: safeUser });
  } catch (error) {
    console.error('Customer login error:', error);
    res.status(500).json({ error: 'Unable to sign in' });
  }
});

// POST /api/auth/admin/login — Separate Admin Login
authRouter.post('/admin/login', authRateLimiter, async (req: Request, res: Response) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Please provide valid administrator credentials',
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const { email, password } = parsed.data;

    const userRecord = await prisma.user.findUnique({
      where: { email },
    });

    if (!userRecord || userRecord.role !== 'ADMIN') {
      res.status(401).json({ error: 'Invalid administrator credentials' });
      return;
    }

    const isValid = await verifyPassword(password, userRecord.passwordHash);
    if (!isValid) {
      res.status(401).json({ error: 'Invalid administrator credentials' });
      return;
    }

    const token = signAuthToken({ sub: userRecord.id, role: userRecord.role });
    setAuthCookie(res, token, userRecord.role);

    const { passwordHash: _ignored, isDemoAccount: _demo, updatedAt: _u, ...safeUser } =
      userRecord;

    res.status(200).json({ user: safeUser });
  } catch (error) {
    console.error('Admin login error:', error);
    res.status(500).json({ error: 'Unable to sign in' });
  }
});

// POST /api/auth/logout — Clear HttpOnly Session Cookie
authRouter.post('/logout', (_req: Request, res: Response) => {
  clearAuthCookie(res);
  res.status(200).json({ message: 'Signed out successfully' });
});

// GET /api/auth/me — Current Authenticated Session User
authRouter.get('/me', requireAuth, (req: Request, res: Response) => {
  res.status(200).json({ user: req.user });
});

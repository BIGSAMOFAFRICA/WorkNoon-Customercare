import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../lib/prisma.ts';
import {
  ADMIN_AUTH_COOKIE_NAME,
  AUTH_COOKIE_NAME,
  verifyAuthToken,
} from '../utils/jwt.ts';

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  company: string | null;
  phone: string | null;
  location: string | null;
  tier: string;
  defaultPayoutMethod: string;
  backupPayoutMethod: string;
  role: 'CUSTOMER' | 'ADMIN';
  createdAt: Date;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const adminSession =
      req.baseUrl === '/api/admin' ||
      req.baseUrl.startsWith('/api/admin/') ||
      (req.baseUrl === '/api/auth' &&
        req.get('x-worknoon-auth-scope') === 'admin');
    const token = adminSession
      ? req.cookies?.[ADMIN_AUTH_COOKIE_NAME] ?? req.cookies?.[AUTH_COOKIE_NAME]
      : req.cookies?.[AUTH_COOKIE_NAME] ?? req.cookies?.[ADMIN_AUTH_COOKIE_NAME];
    if (!token || typeof token !== 'string') {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const payload = verifyAuthToken(token);

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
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

    if (!user) {
      res.status(401).json({ error: 'Session is no longer valid' });
      return;
    }

    req.user = user;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication session' });
  }
}

export function requireRole(...allowedRoles: Array<'CUSTOMER' | 'ADMIN'>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({ error: 'Insufficient permissions for this resource' });
      return;
    }

    next();
  };
}

export function ensureOwnCustomerParam(paramName = 'customerId') {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const targetId = req.params[paramName];
    if (targetId && targetId !== req.user.id) {
      res.status(403).json({
        error: 'Access denied: you cannot access another customer record',
      });
      return;
    }

    next();
  };
}

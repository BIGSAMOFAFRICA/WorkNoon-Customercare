import type { CookieOptions, Response } from 'express';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env, isProduction } from '../config/env.ts';

export const AUTH_COOKIE_NAME = 'worknoon_session';
export const ADMIN_AUTH_COOKIE_NAME = 'worknoon_admin_session';

export interface AuthTokenPayload {
  sub: string;
  role: 'CUSTOMER' | 'ADMIN';
}

export function signAuthToken(payload: AuthTokenPayload): string {
  const options: SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
    issuer: 'worknoon-auth',
    audience: 'worknoon-portal',
  };
  return jwt.sign(payload, env.JWT_SECRET, options);
}

export function verifyAuthToken(token: string): AuthTokenPayload {
  const decoded = jwt.verify(token, env.JWT_SECRET, {
    issuer: 'worknoon-auth',
    audience: 'worknoon-portal',
  });

  if (
    typeof decoded !== 'object' ||
    decoded === null ||
    typeof decoded.sub !== 'string' ||
    (decoded.role !== 'CUSTOMER' && decoded.role !== 'ADMIN')
  ) {
    throw new Error('Invalid token payload');
  }

  return {
    sub: decoded.sub,
    role: decoded.role,
  };
}

export function getAuthCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE ?? isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  };
}

export function setAuthCookie(
  res: Response,
  token: string,
  role: 'CUSTOMER' | 'ADMIN'
): void {
  const cookieName = role === 'ADMIN' ? ADMIN_AUTH_COOKIE_NAME : AUTH_COOKIE_NAME;
  res.cookie(cookieName, token, getAuthCookieOptions());
}

export function clearAuthCookie(res: Response): void {
  const options: CookieOptions = {
    httpOnly: true,
    secure: env.COOKIE_SECURE ?? isProduction,
    sameSite: 'lax',
    path: '/',
  };
  res.clearCookie(AUTH_COOKIE_NAME, options);
  res.clearCookie(ADMIN_AUTH_COOKIE_NAME, options);
}

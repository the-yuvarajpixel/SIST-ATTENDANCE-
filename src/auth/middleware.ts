import type { NextFunction, Request, Response } from 'express';
import {
  checkLoginRateLimit,
  isSameOriginPost,
  readSession,
  type StoredSession,
} from './session';

export interface AuthenticatedRequest extends Request {
  portalSession?: StoredSession;
}

/**
 * Verifies an active, un-expired encrypted HttpOnly session cookie.
 * Strictly rejects unauthenticated or expired requests with HTTP 401.
 */
export function requireAuthSession(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const { session } = readSession(req);
  if (!session) {
    res.status(401).json({ error: 'Authentication required or session expired. Please sign in again.' });
    return;
  }
  req.portalSession = session;
  next();
}

/**
 * Verifies that the authenticated student also has an active, isolated LMS session connected.
 */
export function requireLmsSession(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const { session } = readSession(req);
  if (!session) {
    res.status(401).json({ error: 'Authentication required. Sign in with ERP first.' });
    return;
  }
  if (!session.lmsToken) {
    res.status(403).json({
      error: 'LMS is not connected. Connect your Sathyabama Moodle LMS account to view courses and materials.',
      code: 'lms_not_connected',
    });
    return;
  }
  req.portalSession = session;
  next();
}

/**
 * Enforces same-origin CSRF protection on mutating requests.
 */
export function requireSameOriginCsrf(req: Request, res: Response, next: NextFunction): void {
  if (
    (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH' || req.method === 'DELETE') &&
    !isSameOriginPost(req)
  ) {
    res.status(403).json({ error: 'Cross-origin mutating request rejected.' });
    return;
  }
  next();
}

/**
 * Per-IP sliding-window rate limiter for authentication endpoints.
 */
export function requireAuthRateLimit(req: Request, res: Response, next: NextFunction): void {
  const ip = req.ip || 'local';
  if (!checkLoginRateLimit(ip)) {
    res.status(429).json({ error: 'Too many authentication attempts. Please wait a minute and try again.' });
    return;
  }
  next();
}

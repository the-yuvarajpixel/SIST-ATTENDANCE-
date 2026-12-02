import type { Express, Request, Response } from 'express';
import {
  requireAuthSession,
  requireSameOriginCsrf,
  type AuthenticatedRequest,
} from '../auth/middleware';
import {
  clearSessionCookie,
  readSession,
  stripLmsFromSession,
  toPublicUser,
  type StoredSession,
} from '../auth/session';
import type { UserScopedCache } from '../services/cache';

export interface LogoutCleanupHooks {
  onSessionCleared?: (session: StoredSession) => void;
}

export function performLogout(
  req: Request,
  res: Response,
  userCache: UserScopedCache,
  hooks?: LogoutCleanupHooks
): void {
  const { session } = readSession(req);
  if (session) {
    userCache.clearSession(session);
    hooks?.onSessionCleared?.(session);
  }
  clearSessionCookie(req, res);
  res.json({ ok: true, signedOut: true });
}

export function registerLogoutRoutes(
  app: Express,
  userCache: UserScopedCache,
  hooks?: LogoutCleanupHooks
): void {
  /**
   * POST /api/auth/lms/disconnect
   * Disconnects only the LMS session while keeping the student's ERP session active.
   */
  app.post(
    '/api/auth/lms/disconnect',
    requireSameOriginCsrf,
    requireAuthSession,
    (req: AuthenticatedRequest, res) => {
      const current = req.portalSession!;
      userCache.clearSession(current);
      const updated = stripLmsFromSession(req, res, current);
      res.json({
        ok: true,
        authenticated: true,
        erpConnected: Boolean(updated.erpToken),
        lmsConnected: false,
        user: toPublicUser(updated),
      });
    }
  );

  /**
   * POST /api/auth/logout
   * Completely clears both ERP and LMS sessions, per-user cache, and HttpOnly cookie.
   */
  app.post('/api/auth/logout', requireSameOriginCsrf, (req, res) => {
    performLogout(req, res, userCache, hooks);
  });
}

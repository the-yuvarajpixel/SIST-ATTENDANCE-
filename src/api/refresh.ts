import type { Express } from 'express';
import {
  requireAuthSession,
  requireSameOriginCsrf,
  type AuthenticatedRequest,
} from '../auth/middleware';
import { renewSessionCookie, toPublicUser } from '../auth/session';

export function registerRefreshRoutes(app: Express): void {
  /**
   * POST /api/auth/refresh
   * Renews an active, verified session for another 8-hour window using renewable opaque session cookies
   * instead of storing reusable university passwords.
   */
  app.post(
    '/api/auth/refresh',
    requireSameOriginCsrf,
    requireAuthSession,
    (req: AuthenticatedRequest, res) => {
      const current = req.portalSession!;
      const renewed = renewSessionCookie(req, res, current);
      res.json({
        refreshed: true,
        authenticated: true,
        user: toPublicUser(renewed),
        erpConnected: Boolean(renewed.erpToken),
        lmsConnected: Boolean(renewed.lmsToken),
        expiresAt: new Date(renewed.exp).toISOString(),
      });
    }
  );
}

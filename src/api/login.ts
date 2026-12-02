import type { Express, Response } from 'express';
import { AuthValidationError, authenticateErp } from '../auth/erp-auth';
import { authenticateLms } from '../auth/lms-auth';
import {
  requireAuthRateLimit,
  requireAuthSession,
  requireSameOriginCsrf,
  type AuthenticatedRequest,
} from '../auth/middleware';
import { toPublicUser, writeSessionCookie } from '../auth/session';
import { LiveUpstreamError } from '../core/liveParsers';
import type { UserScopedCache } from '../services/cache';

function sendAuthError(res: Response, err: unknown, fallbackMessage: string): void {
  if (err instanceof AuthValidationError) {
    res.status(err.status).json({
      error: err.message,
      fieldErrors: err.fieldErrors,
    });
    return;
  }
  if (err instanceof LiveUpstreamError) {
    res.status(err.status).json({
      error: err.message,
      code: err.code,
      fieldErrors: err.field ? { [err.field]: err.message } : undefined,
    });
    return;
  }
  const message = err instanceof Error ? err.message : fallbackMessage;
  res.status(502).json({ error: message });
}

export function registerLoginRoutes(app: Express, userCache: UserScopedCache): void {
  /**
   * POST /api/auth/erp
   * Application-owned Sathyabama ERP authentication endpoint.
   * Establishes an encrypted 8-hour HttpOnly session cookie without storing reusable passwords.
   */
  app.post('/api/auth/erp', requireSameOriginCsrf, requireAuthRateLimit, async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    try {
      const result = await authenticateErp({
        registerNumber: typeof body.registerNumber === 'string' ? body.registerNumber : undefined,
        password: typeof body.password === 'string' ? body.password : undefined,
        erpToken: typeof body.erpToken === 'string' ? body.erpToken : undefined,
        name: typeof body.name === 'string' ? body.name : undefined,
        mode:
          body.mode === 'live'
            ? 'live'
            : body.mode === 'demo' || body.mode === 'mock'
              ? 'mock'
              : 'mock',
        erpRole:
          body.erpRole === 'staff' ||
          body.erpRole === 'new-admission' ||
          body.erpRole === 'parent'
            ? body.erpRole
            : 'student',
        keepSignedIn: Boolean(body.keepSignedIn),
      });

      const stored = writeSessionCookie(req, res, {
        registerNumber: result.registerNumber,
        name: result.name,
        mode: result.mode,
        erpRole: result.erpRole,
        erpToken: result.erpToken,
        erpStudentId: result.erpStudentId,
        // Keep LMS disconnected by default in live mode; auto-connected in demo mode so LMS explorer works right away unless disconnected
        lmsToken: result.mode === 'mock' && body.connectDemoLms !== false ? 'mock-lms-token' : undefined,
        lmsUserId: result.mode === 'mock' && body.connectDemoLms !== false ? 1042 : undefined,
      });

      res.json({
        authenticated: true,
        user: toPublicUser(stored),
        erpConnected: Boolean(stored.erpToken),
        lmsConnected: Boolean(stored.lmsToken),
        expiresAt: new Date(stored.exp).toISOString(),
        keepSignedInSupported: Boolean(body.keepSignedIn),
      });
    } catch (err) {
      sendAuthError(res, err, 'Unable to verify Sathyabama ERP credentials.');
    }
  });

  /**
   * POST /api/auth/lms
   * Application-owned Sathyabama Moodle LMS authentication endpoint.
   * Requires an active ERP session and maintains an isolated LMS credential inside the encrypted session.
   */
  app.post(
    '/api/auth/lms',
    requireSameOriginCsrf,
    requireAuthRateLimit,
    requireAuthSession,
    async (req: AuthenticatedRequest, res) => {
      const current = req.portalSession!;
      const body = (req.body ?? {}) as Record<string, unknown>;
      const lmsMode: 'mock' | 'live' =
        body.mode === 'live'
          ? 'live'
          : body.mode === 'mock' || body.mode === 'demo'
            ? 'mock'
            : current.mode;

      try {
        const result = await authenticateLms(
          {
            username: typeof body.username === 'string' ? body.username : undefined,
            password: typeof body.password === 'string' ? body.password : undefined,
            lmsToken: typeof body.lmsToken === 'string' ? body.lmsToken : undefined,
            mode: lmsMode,
          },
          current.registerNumber
        );

        userCache.clearSession(current);
        const stored = writeSessionCookie(req, res, {
          registerNumber: current.registerNumber,
          name: current.name,
          mode: lmsMode === 'live' ? 'live' : current.mode,
          erpRole: current.erpRole,
          erpToken: current.erpToken,
          erpStudentId: current.erpStudentId,
          lmsToken: result.lmsToken,
          lmsUserId: result.lmsUserId,
        });

        res.json({
          authenticated: true,
          lmsConnected: true,
          lmsUser: result.fullname,
          user: toPublicUser(stored),
          expiresAt: new Date(stored.exp).toISOString(),
        });
      } catch (err) {
        sendAuthError(res, err, 'Unable to connect Sathyabama Moodle LMS.');
      }
    }
  );
}

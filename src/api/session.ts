import type { Express } from 'express';
import {
  requireAuthSession,
  requireLmsSession,
  type AuthenticatedRequest,
} from '../auth/middleware';
import { readSession, toPublicUser } from '../auth/session';
import { LiveUpstreamError } from '../core/liveParsers';
import type { UserScopedCache } from '../services/cache';
import {
  getErpAttendance,
  getErpFees,
  getErpMarks,
  getErpResults,
  getErpStudentProfile,
} from '../services/erp-client';
import {
  getLmsAssignments,
  getLmsCourses,
  resolveAuthorizedLmsResource,
} from '../services/lms-client';

function sanitizeDownloadFilename(name: string): string {
  return name.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 120) || 'study-material.txt';
}

export function registerSessionAndDataRoutes(app: Express, userCache: UserScopedCache): void {
  /**
   * GET /api/auth/session
   * Strictly inspects the encrypted HttpOnly session cookie without auto-creating a demo session.
   */
  app.get('/api/auth/session', (req, res) => {
    const { session } = readSession(req);
    if (!session) {
      res.json({
        authenticated: false,
        user: null,
        erpConnected: false,
        lmsConnected: false,
        expiresAt: null,
      });
      return;
    }

    res.json({
      authenticated: true,
      user: toPublicUser(session),
      erpConnected: Boolean(session.erpToken),
      lmsConnected: Boolean(session.lmsToken),
      expiresAt: new Date(session.exp).toISOString(),
    });
  });

  /**
   * GET /api/student/profile
   */
  app.get('/api/student/profile', requireAuthSession, async (req: AuthenticatedRequest, res) => {
    const session = req.portalSession!;
    const forceRefresh = req.query.refresh === '1';
    try {
      const result = await userCache.getOrFetch(
        session,
        'api:student:profile',
        () => getErpStudentProfile(session),
        { forceRefresh }
      );
      res.json({
        data: result.data,
        stale: result.stale,
        fetchedAt: result.fetchedAt,
        source: session.mode === 'live' && !session.erpToken && session.lmsToken ? 'LMS' : 'ERP',
        mode: session.mode,
      });
    } catch (err) {
      const status = err instanceof LiveUpstreamError ? err.status : 503;
      res.status(status).json({ error: err instanceof Error ? err.message : 'Unable to fetch student profile.' });
    }
  });

  /**
   * GET /api/attendance
   */
  app.get('/api/attendance', requireAuthSession, async (req: AuthenticatedRequest, res) => {
    const session = req.portalSession!;
    const rawEndDate = typeof req.query.endDate === 'string' ? req.query.endDate.trim() : undefined;
    if (rawEndDate && !/^\d{4}-\d{2}-\d{2}$/.test(rawEndDate)) {
      res.status(400).json({ error: 'Invalid endDate format. Expected YYYY-MM-DD.' });
      return;
    }
    const forceRefresh = req.query.refresh === '1';
    const cacheKey = rawEndDate ? `api:attendance:${rawEndDate}` : 'api:attendance';
    try {
      const result = await userCache.getOrFetch(
        session,
        cacheKey,
        () => getErpAttendance(session, rawEndDate),
        { forceRefresh }
      );
      res.json({
        data: result.data,
        stale: result.stale,
        fetchedAt: result.fetchedAt,
        source: 'ERP',
        mode: session.mode,
      });
    } catch (err) {
      const status = err instanceof LiveUpstreamError ? err.status : 503;
      res.status(status).json({ error: err instanceof Error ? err.message : 'Unable to fetch attendance.' });
    }
  });

  /**
   * GET /api/marks
   */
  app.get('/api/marks', requireAuthSession, async (req: AuthenticatedRequest, res) => {
    const session = req.portalSession!;
    const forceRefresh = req.query.refresh === '1';
    try {
      const result = await userCache.getOrFetch(
        session,
        'api:marks',
        () => getErpMarks(session),
        { forceRefresh }
      );
      res.json({
        data: result.data,
        stale: result.stale,
        fetchedAt: result.fetchedAt,
        source: 'ERP',
        mode: session.mode,
      });
    } catch (err) {
      const status = err instanceof LiveUpstreamError ? err.status : 503;
      res.status(status).json({ error: err instanceof Error ? err.message : 'Unable to fetch marks.' });
    }
  });

  /**
   * GET /api/results
   */
  app.get('/api/results', requireAuthSession, async (req: AuthenticatedRequest, res) => {
    const session = req.portalSession!;
    const forceRefresh = req.query.refresh === '1';
    try {
      const result = await userCache.getOrFetch(
        session,
        'api:results',
        () => getErpResults(session),
        { forceRefresh }
      );
      res.json({
        data: result.data,
        stale: result.stale,
        fetchedAt: result.fetchedAt,
        source: 'ERP',
        mode: session.mode,
      });
    } catch (err) {
      const status = err instanceof LiveUpstreamError ? err.status : 503;
      res.status(status).json({ error: err instanceof Error ? err.message : 'Unable to fetch semester results.' });
    }
  });

  /**
   * GET /api/fees
   * Read-only proposed/demo fees view (zero payment gateway).
   */
  app.get('/api/fees', requireAuthSession, async (req: AuthenticatedRequest, res) => {
    const session = req.portalSession!;
    const forceRefresh = req.query.refresh === '1';
    try {
      const result = await userCache.getOrFetch(
        session,
        'api:fees',
        () => getErpFees(session),
        { forceRefresh }
      );
      res.json({
        data: result.data,
        stale: result.stale,
        fetchedAt: result.fetchedAt,
        source: 'ERP',
        mode: session.mode,
      });
    } catch (err) {
      res.status(503).json({ error: err instanceof Error ? err.message : 'Unable to load fee ledger.' });
    }
  });

  /**
   * GET /api/lms/courses
   */
  app.get('/api/lms/courses', requireLmsSession, async (req: AuthenticatedRequest, res) => {
    const session = req.portalSession!;
    const forceRefresh = req.query.refresh === '1';
    try {
      const result = await userCache.getOrFetch(
        session,
        'api:lms:courses',
        () => getLmsCourses(session),
        { forceRefresh }
      );
      res.json({
        data: result.data,
        stale: result.stale,
        fetchedAt: result.fetchedAt,
        source: 'LMS',
        mode: session.mode,
      });
    } catch (err) {
      const status = err instanceof LiveUpstreamError ? err.status : 503;
      res.status(status).json({ error: err instanceof Error ? err.message : 'Unable to fetch LMS courses.' });
    }
  });

  /**
   * GET /api/lms/assignments
   */
  app.get('/api/lms/assignments', requireLmsSession, async (req: AuthenticatedRequest, res) => {
    const session = req.portalSession!;
    const forceRefresh = req.query.refresh === '1';
    try {
      const result = await userCache.getOrFetch(
        session,
        'api:lms:assignments',
        () => getLmsAssignments(session),
        { forceRefresh }
      );
      res.json({
        data: result.data,
        stale: result.stale,
        fetchedAt: result.fetchedAt,
        source: 'LMS',
        mode: session.mode,
      });
    } catch (err) {
      const status = err instanceof LiveUpstreamError ? err.status : 503;
      res.status(status).json({ error: err instanceof Error ? err.message : 'Unable to fetch LMS assignments.' });
    }
  });

  /**
   * GET /api/lms/download/:resourceId
   * Authorized, token-free study material download proxy.
   * Rejects unauthenticated users, disconnected LMS sessions, path traversal, and unauthorized resource IDs.
   */
  app.get(
    '/api/lms/download/:resourceId',
    requireLmsSession,
    async (req: AuthenticatedRequest, res) => {
      const session = req.portalSession!;
      const resourceId = typeof req.params.resourceId === 'string' ? req.params.resourceId : '';
      const resolved = await resolveAuthorizedLmsResource(session, resourceId);
      if (!resolved) {
        res.status(404).json({ error: 'Requested study material was not found or is not accessible.' });
        return;
      }

      const safeName = sanitizeDownloadFilename(`${resolved.resource.id}_${resolved.resource.fileName}.txt`);
      res.setHeader('Content-Type', resolved.contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, no-store');
      res.send(resolved.contentBuffer);
    }
  );
}

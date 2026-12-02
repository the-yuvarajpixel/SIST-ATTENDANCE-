import 'dotenv/config';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { getTodayLocalDateKey, normalizeAttendanceEndDate } from './src/core/attendance';
import { TwoTierCache } from './src/core/cache';
import { registerLoginRoutes } from './src/api/login';
import { registerLogoutRoutes } from './src/api/logout';
import { registerRefreshRoutes } from './src/api/refresh';
import { registerSessionAndDataRoutes } from './src/api/session';
import { UserScopedCache } from './src/services/cache';
import { mergeCaeMarks } from './src/core/caeUpload';
import { extractErpAccessToken } from './src/core/erpTokenHelper';
import { LiveUpstreamError } from './src/core/liveParsers';
import {
  SchemaValidationError,
  validateAttendance,
  validateCaeMarks,
  validateDeadlines,
  validateNotifications,
  validateProfile,
  validateResults,
  validateTimetable,
} from './src/core/schemas';
import type {
  DataOrigin,
  DataSourceMode,
  ErpUserRole,
  HealthCheckItem,
  HealthReport,
  PortalSyncReport,
  PortalSyncSectionResult,
  ResultsPayload,
  SectionEnvelope,
  SubjectCaeMark,
} from './src/core/types';
import {
  exchangeErpCredentialsForToken,
  exchangeMoodleCredentialsForToken,
  fetchLiveAttendance,
  fetchLiveCaeMarksDirect,
  fetchLiveDeadlines,
  fetchLiveNotifications,
  fetchLiveProfile,
  fetchLiveResults,
  fetchLiveTimetable,
  getLiveAdapterConfig,
  probeUpstreamReachability,
  uploadLiveCaeMarksToErp,
  verifyErpToken,
  verifyMoodleToken,
} from './src/server/liveAdapters';
import {
  buildMockAttendance,
  buildMockDeadlines,
  buildMockNotifications,
  buildMockProfile,
  buildMockResults,
  buildMockTimetable,
} from './src/server/mockData';
import {
  checkLoginRateLimit,
  clearSessionCookie,
  isSameOriginPost,
  isSessionSecretConfigured,
  readSession,
  toPublicUser,
  writeSessionCookie,
  type StoredSession,
} from './src/server/session';

if (process.argv.includes('--production')) process.env.NODE_ENV = 'production';

const PORT = Number(process.env.PORT) || 3000;
const DEFAULT_MODE: DataSourceMode = process.env.DATA_SOURCE === 'live' ? 'live' : 'mock';
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_TOKEN_LENGTH = 1500;
const PORTAL_ID_REGEX = /^[A-Za-z0-9_-]{4,20}$/;
const STAFF_EMAIL_REGEX = /^[A-Za-z0-9._%+-]{2,64}@[A-Za-z0-9.-]{2,80}\.[A-Za-z]{2,12}$/;

function isValidPortalId(id: string, role: ErpUserRole): boolean {
  if (PORTAL_ID_REGEX.test(id)) return true;
  return role === 'staff' && STAFF_EMAIL_REGEX.test(id);
}

function normalizePastedToken(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/^["']+|["']+$/g, '').trim();
}

function parseErpRole(raw: unknown): ErpUserRole {
  if (raw === 'staff' || raw === 'new-admission' || raw === 'parent' || raw === 'student') {
    return raw;
  }
  return 'student';
}

const cache = new TwoTierCache();
const userCache = new UserScopedCache(cache);

// Per-user simulated ERP outage toggle so users can verify stale-while-error resilience live.
const simulatedErpOutage = new Set<string>();

// Per-user uploaded CAE marks overlay (bounded to prevent memory exhaustion, cleared on logout).
const uploadedCaeMarks = new Map<string, SubjectCaeMark[]>();

function applyUploadedCaeOverlay(userHash: string, payload: ResultsPayload): ResultsPayload {
  const custom = uploadedCaeMarks.get(userHash);
  if (!custom || custom.length === 0) return payload;
  return {
    ...payload,
    caeMarks: custom,
    caeMarksUploaded: true,
  };
}

function resolveActiveSession(
  req: express.Request,
  res: express.Response,
  forceDemoAutostart = false
): StoredSession | null {
  const { session, explicitlySignedOut } = readSession(req);
  if (session) return session;
  if (!forceDemoAutostart && (explicitlySignedOut || DEFAULT_MODE === 'live')) return null;

  // Start a deterministic demo session for instant preview or ?autostart=1
  return writeSessionCookie(req, res, {
    registerNumber: '42110482',
    name: 'Arjun Subramanian',
    mode: 'mock',
    erpToken: 'mock-erp-session',
    lmsToken: 'mock-lms-token',
  });
}

export function createApp() {
  if (process.env.NODE_ENV === 'production' && !isSessionSecretConfigured()) {
    throw new Error('Set SESSION_SECRET before production startup');
  }
  const app = express();
  app.set('trust proxy', process.env.VERCEL ? 1 : false);
  app.disable('x-powered-by');

  // Baseline security headers (iframe-compatible for AI Studio preview)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Enforce same-origin on mutating API routes
  app.use('/api', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'POST' && !isSameOriginPost(req)) {
      res.status(403).json({ error: 'Cross-origin POST request rejected.' });
      return;
    }
    next();
  });

  app.use('/api', express.json({ limit: '64kb' }));

  // Health endpoint (no sign-in required, no secrets exposed)
  app.get('/api/health', async (req, res) => {
    const deep = req.query.deep === '1';
    const { session } = readSession(req);
    const activeMode: DataSourceMode = session?.mode ?? DEFAULT_MODE;
    const userHash = session
      ? TwoTierCache.hashUserKey(JSON.stringify([session.registerNumber, session.name, session.exp]))
      : null;
    const outageOn = userHash ? simulatedErpOutage.has(userHash) : false;
    const secretConfigured = isSessionSecretConfigured();
    const cacheInfo = cache.stats();
    const liveConfig = getLiveAdapterConfig();

    const erpProbePath = liveConfig.erpHost === 'erp.sathyabama.ac.in' ? '/account/login' : '/';
    const [erpProbe, lmsProbe] = deep
      ? await Promise.all([
          liveConfig.erpBaseUrl
            ? probeUpstreamReachability(liveConfig.erpBaseUrl, erpProbePath)
            : Promise.resolve(null),
          liveConfig.lmsBaseUrl
            ? probeUpstreamReachability(liveConfig.lmsBaseUrl, '/login/index.php')
            : Promise.resolve(null),
        ])
      : [null, null];

    const erpCheck: HealthCheckItem = (() => {
      if (outageOn) {
        return {
          id: 'erp-adapter',
          label: 'College ERP adapter',
          status: 'error',
          summary: 'Simulated ERP outage is active — ERP sections fall back to last cached copy (stale-while-error).',
          action: 'Disable simulated ERP outage below to restore refresh.',
        };
      }
      if (liveConfig.erpConfigError) {
        return {
          id: 'erp-adapter',
          label: 'College ERP adapter',
          status: 'error',
          summary: `Invalid ERP_BASE_URL configuration: ${liveConfig.erpConfigError}`,
          action: 'Set a valid public HTTPS URL for ERP_BASE_URL in environment variables.',
        };
      }
      if (!liveConfig.erpBaseUrl) {
        return {
          id: 'erp-adapter',
          label: 'College ERP adapter',
          status: activeMode === 'live' ? 'warning' : 'warning',
          summary:
            activeMode === 'live'
              ? 'ERP_BASE_URL is not configured. Live Moodle LMS sync works, while ERP sections need ERP_BASE_URL.'
              : 'Live ERP adapter is ready once ERP_BASE_URL is set. Currently running in sample data mode.',
          action: 'Set ERP_BASE_URL (e.g. your HTTPS ERP gateway URL) in environment variables to enable live ERP sync.',
        };
      }
      if (erpProbe) {
        return {
          id: 'erp-adapter',
          label: 'College ERP adapter',
          status: erpProbe.reachable ? 'ok' : 'error',
          summary: erpProbe.summary,
          action: erpProbe.reachable
            ? undefined
            : 'Verify ERP_BASE_URL is reachable from this host and not blocked by a firewall.',
        };
      }
      return {
        id: 'erp-adapter',
        label: 'College ERP adapter',
        status: 'ok',
        summary: `Configured for ${liveConfig.erpHost}. Run a deep check to test live reachability.`,
      };
    })();

    const lmsCheck: HealthCheckItem = (() => {
      if (liveConfig.lmsConfigError) {
        return {
          id: 'lms-adapter',
          label: 'Moodle LMS web-services adapter',
          status: 'error',
          summary: `Invalid LMS_BASE_URL configuration: ${liveConfig.lmsConfigError}`,
          action: 'Set a valid public HTTPS URL for LMS_BASE_URL in environment variables.',
        };
      }
      if (!liveConfig.lmsBaseUrl) {
        return {
          id: 'lms-adapter',
          label: 'Moodle LMS web-services adapter',
          status: 'error',
          summary: 'LMS_BASE_URL is not configured.',
          action: 'Set LMS_BASE_URL (default: https://sathyabama.cognibot.in).',
        };
      }
      if (lmsProbe) {
        return {
          id: 'lms-adapter',
          label: 'Moodle LMS web-services adapter',
          status: lmsProbe.reachable ? 'ok' : 'warning',
          summary: lmsProbe.summary,
          action: lmsProbe.reachable
            ? undefined
            : 'Check outbound HTTPS access to Moodle LMS or update LMS_BASE_URL.',
        };
      }
      return {
        id: 'lms-adapter',
        label: 'Moodle LMS web-services adapter',
        status: 'ok',
        summary: `Live Moodle REST adapter ready (${liveConfig.lmsHost}). Sign in with your Moodle web-service token to sync deadlines and notifications.`,
      };
    })();

    const checks: HealthCheckItem[] = [
      {
        id: 'data-source',
        label: 'Data source mode',
        status: 'ok',
        summary:
          session?.mode === 'live'
            ? 'Live session active — fetching data directly from verified upstream ERP / Moodle LMS endpoints.'
            : session?.mode === 'mock' && DEFAULT_MODE === 'live'
              ? 'Sample data session active (server default is live mode). Switch to Live ERP / LMS anytime.'
              : DEFAULT_MODE === 'live'
                ? 'Server default is live mode. Sign in with your verified ERP or Moodle LMS tokens.'
                : 'Sample data mode active (live ERP + Moodle LMS sign-in is also enabled from the Sign-In screen).',
      },
      {
        id: 'session-secret',
        label: 'Session cookie encryption (AES-256-GCM)',
        status: secretConfigured ? 'ok' : 'warning',
        summary: secretConfigured
          ? 'Custom 32+ character SESSION_SECRET is active for HttpOnly cookies.'
          : 'Using a random per-process development key. Set a 32+ character SESSION_SECRET before deploying online.',
        action: secretConfigured ? undefined : 'Set SESSION_SECRET in your environment variables.',
      },
      erpCheck,
      lmsCheck,
      {
        id: 'cache',
        label: 'Two-tier per-user cache',
        status: 'ok',
        summary: `${cacheInfo.entries} cached section${cacheInfo.entries === 1 ? '' : 's'} active (${cacheInfo.diskBacked ? 'memory + JSON file' : 'memory only'}).`,
      },
    ];

    const report: HealthReport = {
      status: checks.some((check) => check.status !== 'ok') ? 'degraded' : 'ok',
      mode: activeMode,
      checkedAt: new Date().toISOString(),
      deep,
      erpOutageSimulated: outageOn,
      checks,
      liveAdapters: {
        erpConfigured: Boolean(liveConfig.erpBaseUrl),
        lmsConfigured: Boolean(liveConfig.lmsBaseUrl),
        erpHost: liveConfig.erpHost,
        lmsHost: liveConfig.lmsHost,
      },
    };
    res.json(report);
  });

  // Session inspection (auto-starts demo session only when ?autostart=1 is requested)
  app.get('/api/session', (req, res) => {
    const autostart = req.query.autostart === '1';
    const session = autostart ? resolveActiveSession(req, res, true) : readSession(req).session;
    if (!session) {
      res.json({ authenticated: false, user: null });
      return;
    }
    res.json({ authenticated: true, user: toPublicUser(session) });
  });

  // Sign in (never stores passwords; accepts mock register number OR verified live ERP/LMS tokens)
  app.post('/api/auth/login', async (req, res) => {
    const ip = req.ip || 'local';
    if (!checkLoginRateLimit(ip)) {
      res.status(429).json({ error: 'Too many sign-in attempts. Please wait a minute and try again.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawRegisterNumber = typeof body.registerNumber === 'string' ? body.registerNumber.trim() : '';
    const displayName = typeof body.name === 'string' ? body.name.trim() : '';
    if (displayName.length > 100) {
      res.status(400).json({ error: 'Display name must be at most 100 characters.' });
      return;
    }
    const mode: DataSourceMode = body.mode === 'live' ? 'live' : 'mock';
    const erpRole: ErpUserRole = parseErpRole(body.erpRole);
    let erpToken = normalizePastedToken(body.erpToken);
    const extractedErpHint = erpToken ? extractErpAccessToken(erpToken) : null;
    if (extractedErpHint?.token) {
      erpToken = extractedErpHint.token;
    }
    let registerNumber =
      rawRegisterNumber ||
      (extractedErpHint?.registerNumber && isValidPortalId(extractedErpHint.registerNumber, erpRole)
        ? extractedErpHint.registerNumber
        : '');
    const erpUsername = typeof body.erpUsername === 'string' ? body.erpUsername.trim() : '';
    const erpPassword = typeof body.erpPassword === 'string' ? body.erpPassword : '';
    const usingErpCreds = Boolean(erpUsername || erpPassword);

    let lmsToken = normalizePastedToken(body.lmsToken);
    const lmsUsername = typeof body.lmsUsername === 'string' ? body.lmsUsername.trim() : '';
    const lmsPassword = typeof body.lmsPassword === 'string' ? body.lmsPassword : '';
    const usingMoodleCreds = Boolean(lmsUsername || lmsPassword);

    const fieldErrors: Record<string, string> = {};
    const allowServerResolvedReg = mode === 'live' && Boolean(erpToken);
    if (!registerNumber && !allowServerResolvedReg) {
      fieldErrors.registerNumber =
        erpRole === 'staff'
          ? 'Enter your Sathyabama official email or staff number.'
          : erpRole === 'new-admission'
            ? 'Enter your application or register number.'
            : 'Enter your Sathyabama register number (e.g. 42110482).';
    } else if (registerNumber && !isValidPortalId(registerNumber, erpRole)) {
      fieldErrors.registerNumber =
        erpRole === 'staff'
          ? 'Enter a valid official email (e.g. name@sathyabama.ac.in) or 4–20 character staff ID.'
          : 'ID must be 4–20 letters, digits, hyphens, or underscores without spaces.';
    }

    if (mode === 'live') {
      if (!usingErpCreds && !usingMoodleCreds && !erpToken && !lmsToken) {
        fieldErrors.erpPassword =
          'Enter your College ERP register number and password (and optionally your Moodle LMS password) to sign in.';
      }
      if (usingErpCreds) {
        const effectiveErpUser = erpUsername || registerNumber;
        if (!effectiveErpUser) {
          fieldErrors.erpUsername = 'Enter your College ERP username or register number.';
        } else if (effectiveErpUser.length > 150) {
          fieldErrors.erpUsername = 'ERP username is too long.';
        }
        if (!erpPassword) {
          fieldErrors.erpPassword = 'Enter your College ERP password.';
        } else if (erpPassword.length > 256) {
          fieldErrors.erpPassword = 'Password exceeds maximum allowed length.';
        }
      }
      if (usingMoodleCreds) {
        const effectiveLmsUser = lmsUsername || registerNumber;
        if (!effectiveLmsUser) {
          fieldErrors.lmsUsername = 'Enter your Moodle LMS username or register number.';
        } else if (effectiveLmsUser.length > 150) {
          fieldErrors.lmsUsername = 'Moodle username is too long.';
        }
        if (!lmsPassword) {
          fieldErrors.lmsPassword = 'Enter your Moodle LMS password.';
        } else if (lmsPassword.length > 256) {
          fieldErrors.lmsPassword = 'Password exceeds maximum allowed length.';
        }
      }
      if (erpToken && (erpToken.length < 8 || erpToken.length > MAX_TOKEN_LENGTH)) {
        fieldErrors.erpToken = `ERP session token must be 8–${MAX_TOKEN_LENGTH} characters.`;
      }
      if (lmsToken && (lmsToken.length < 8 || lmsToken.length > MAX_TOKEN_LENGTH)) {
        fieldErrors.lmsToken = `Moodle LMS token must be 8–${MAX_TOKEN_LENGTH} characters.`;
      }
    }

    if (Object.keys(fieldErrors).length > 0) {
      res.status(400).json({ error: 'Please fix the highlighted fields.', fieldErrors });
      return;
    }

    if (mode === 'live') {
      try {
        let verifiedMoodleInfo: { userid: number; fullname: string } | null = null;
        let verifiedErpName: string | null = null;
        let verifiedErpStudentId: string | undefined;
        let erpExchangedFromLogin = false;
        let partialWarning: string | undefined;

        if (!lmsToken && usingMoodleCreds) {
          // Exchange Moodle username/password once for a web-service token; password is never persisted.
          lmsToken = await exchangeMoodleCredentialsForToken(lmsUsername || registerNumber, lmsPassword);
        }

        if (lmsToken) {
          const siteInfo = await verifyMoodleToken(lmsToken);
          verifiedMoodleInfo = { userid: siteInfo.userid, fullname: siteInfo.fullname };
        }

        if (!erpToken && usingErpCreds) {
          try {
            // Exchange ERP username/password once for an access token; password is never persisted.
            const erpAuth = await exchangeErpCredentialsForToken(erpUsername || registerNumber, erpPassword, {
              role: erpRole,
            });
            erpToken = erpAuth.token;
            verifiedErpName = erpAuth.studentName ?? null;
            verifiedErpStudentId = erpAuth.studentId;
            erpExchangedFromLogin = true;
          } catch (erpErr) {
            if (
              lmsToken &&
              erpErr instanceof LiveUpstreamError &&
              erpErr.code === 'erp_browser_login_required'
            ) {
              // Keep the verified Moodle LMS live session if ERP requests an interactive OTP or browser challenge.
              partialWarning =
                'Moodle LMS connected and synced! College ERP requested additional verification on erp.sathyabama.ac.in — retry signing in with your ERP password from Attendance or Sync ERP & LMS.';
            } else {
              throw erpErr;
            }
          }
        }

        if (erpToken && !erpExchangedFromLogin) {
          const erpProfile = await verifyErpToken(
            erpToken,
            (registerNumber || 'STUDENT').toUpperCase(),
            displayName || extractedErpHint?.studentName || verifiedMoodleInfo?.fullname,
            Boolean(lmsToken)
          );
          verifiedErpName = erpProfile.name;
          verifiedErpStudentId = erpProfile.erpStudentId;
          if (
            !registerNumber &&
            erpProfile.registerNumber &&
            isValidPortalId(erpProfile.registerNumber, erpRole)
          ) {
            registerNumber = erpProfile.registerNumber;
          } else if (!registerNumber && verifiedErpStudentId && isValidPortalId(verifiedErpStudentId, erpRole)) {
            registerNumber = verifiedErpStudentId;
          } else if (!registerNumber) {
            registerNumber = 'ERPUSER';
          }
        }

        const resolvedName = (
          displayName ||
          verifiedErpName ||
          extractedErpHint?.studentName ||
          verifiedMoodleInfo?.fullname ||
          registerNumber.toUpperCase()
        ).slice(0, 100);

        const stored = writeSessionCookie(req, res, {
          registerNumber: registerNumber.toUpperCase(),
          name: resolvedName,
          mode: 'live',
          erpRole,
          erpToken: erpToken || undefined,
          erpStudentId: verifiedErpStudentId,
          lmsToken: lmsToken || undefined,
          lmsUserId: verifiedMoodleInfo?.userid,
        });

        res.json({ authenticated: true, user: toPublicUser(stored), warning: partialWarning });
        return;
      } catch (err) {
        if (err instanceof LiveUpstreamError) {
          res.status(err.status).json({
            error: err.message,
            code: err.code,
            fieldErrors: err.field ? { [err.field]: err.message } : undefined,
          });
          return;
        }
        const message = err instanceof Error ? err.message : 'Unable to verify live credentials.';
        res.status(502).json({ error: message });
        return;
      }
    }

    const profile = buildMockProfile(registerNumber, displayName || undefined, erpRole);
    const stored = writeSessionCookie(req, res, {
      registerNumber: profile.registerNumber,
      name: profile.name,
      mode: 'mock',
      erpRole,
      erpToken: 'mock-erp-session',
      lmsToken: 'mock-lms-token',
    });

    res.json({ authenticated: true, user: toPublicUser(stored) });
  });

  // Application-owned ERP/LMS authentication, session, refresh, logout & data routes (src/api/*)
  registerLoginRoutes(app, userCache);
  registerRefreshRoutes(app);
  registerLogoutRoutes(app, userCache, {
    onSessionCleared: (session) => {
      const userHash = TwoTierCache.hashUserKey(
        JSON.stringify([session.registerNumber, session.name, session.exp])
      );
      cache.clearUser(userHash);
      simulatedErpOutage.delete(userHash);
      uploadedCaeMarks.delete(userHash);
    },
  });
  registerSessionAndDataRoutes(app, userCache);

  // Connect or update live Moodle LMS and/or College ERP credentials in-place without losing the other portal
  app.post('/api/auth/connect', async (req, res) => {
    const ip = req.ip || 'local';
    if (!checkLoginRateLimit(ip)) {
      res.status(429).json({ error: 'Too many connection attempts. Please wait a minute and try again.' });
      return;
    }

    const session = resolveActiveSession(req, res);
    if (!session) {
      res.status(401).json({ error: 'Sign in required.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const erpRole: ErpUserRole = body.erpRole ? parseErpRole(body.erpRole) : (session.erpRole ?? 'student');
    const nextRegRaw =
      typeof body.registerNumber === 'string' && body.registerNumber.trim()
        ? body.registerNumber.trim()
        : session.registerNumber;
    let incomingErpToken = normalizePastedToken(body.erpToken);
    const erpUsername = typeof body.erpUsername === 'string' ? body.erpUsername.trim() : '';
    const erpPassword = typeof body.erpPassword === 'string' ? body.erpPassword : '';
    const usingErpCreds = Boolean(erpUsername || erpPassword);

    let incomingLmsToken = normalizePastedToken(body.lmsToken);
    const lmsUsername = typeof body.lmsUsername === 'string' ? body.lmsUsername.trim() : '';
    const lmsPassword = typeof body.lmsPassword === 'string' ? body.lmsPassword : '';
    const usingMoodleCreds = Boolean(lmsUsername || lmsPassword);

    const fieldErrors: Record<string, string> = {};
    if (!isValidPortalId(nextRegRaw, erpRole)) {
      fieldErrors.registerNumber =
        erpRole === 'staff'
          ? 'Enter a valid official email (e.g. name@sathyabama.ac.in) or 4–20 character staff ID.'
          : 'ID must be 4–20 letters, digits, hyphens, or underscores without spaces.';
    }
    if (!incomingErpToken && !usingErpCreds && !incomingLmsToken && !usingMoodleCreds) {
      fieldErrors.erpPassword = 'Enter your College ERP or Moodle LMS password to connect.';
    }
    if (usingErpCreds) {
      const effectiveErpUser = erpUsername || nextRegRaw;
      if (!effectiveErpUser || effectiveErpUser.length > 150) {
        fieldErrors.erpUsername = 'Enter a valid College ERP username or register number.';
      }
      if (!erpPassword) {
        fieldErrors.erpPassword = 'Enter your College ERP password.';
      } else if (erpPassword.length > 256) {
        fieldErrors.erpPassword = 'Password exceeds maximum allowed length.';
      }
    }
    if (usingMoodleCreds) {
      const effectiveUser = lmsUsername || nextRegRaw;
      if (!effectiveUser || effectiveUser.length > 150) {
        fieldErrors.lmsUsername = 'Enter a valid Moodle LMS username or register number.';
      }
      if (!lmsPassword) {
        fieldErrors.lmsPassword = 'Enter your Moodle LMS password.';
      } else if (lmsPassword.length > 256) {
        fieldErrors.lmsPassword = 'Password exceeds maximum allowed length.';
      }
    }
    if (incomingErpToken && (incomingErpToken.length < 8 || incomingErpToken.length > MAX_TOKEN_LENGTH)) {
      fieldErrors.erpToken = `ERP session token must be 8–${MAX_TOKEN_LENGTH} characters.`;
    }
    if (incomingLmsToken && (incomingLmsToken.length < 8 || incomingLmsToken.length > MAX_TOKEN_LENGTH)) {
      fieldErrors.lmsToken = `Moodle LMS token must be 8–${MAX_TOKEN_LENGTH} characters.`;
    }

    if (Object.keys(fieldErrors).length > 0) {
      res.status(400).json({ error: 'Please fix the highlighted fields.', fieldErrors });
      return;
    }

    try {
      const nextRegisterNumber = nextRegRaw.toUpperCase();
      let verifiedMoodleInfo: { userid: number; fullname: string } | null = null;
      let verifiedErpName: string | null = null;
      let verifiedErpStudentId: string | undefined;
      let erpExchangedFromLogin = false;
      let partialWarning: string | undefined;

      if (!incomingLmsToken && usingMoodleCreds) {
        incomingLmsToken = await exchangeMoodleCredentialsForToken(lmsUsername || nextRegisterNumber, lmsPassword);
      }

      if (incomingLmsToken) {
        const siteInfo = await verifyMoodleToken(incomingLmsToken);
        verifiedMoodleInfo = { userid: siteInfo.userid, fullname: siteInfo.fullname };
      }

      if (!incomingErpToken && usingErpCreds) {
        try {
          const erpAuth = await exchangeErpCredentialsForToken(erpUsername || nextRegisterNumber, erpPassword, {
            role: erpRole,
          });
          incomingErpToken = erpAuth.token;
          verifiedErpName = erpAuth.studentName ?? null;
          verifiedErpStudentId = erpAuth.studentId;
          erpExchangedFromLogin = true;
        } catch (erpErr) {
          if (
            incomingLmsToken &&
            erpErr instanceof LiveUpstreamError &&
            erpErr.code === 'erp_browser_login_required'
          ) {
            partialWarning =
              'Moodle LMS connected! College ERP requested additional verification on erp.sathyabama.ac.in — retry signing in with your ERP password below.';
          } else {
            throw erpErr;
          }
        }
      }

      const existingLiveLms = session.mode === 'live' ? session.lmsToken : undefined;
      const existingLiveErp = session.mode === 'live' ? session.erpToken : undefined;
      const finalLmsToken = incomingLmsToken || existingLiveLms;
      const finalErpToken = incomingErpToken || existingLiveErp;

      let resolvedRegisterNumber = nextRegisterNumber;
      if (incomingErpToken && !erpExchangedFromLogin) {
        const erpHint = extractErpAccessToken(incomingErpToken);
        if (erpHint.token) {
          incomingErpToken = erpHint.token;
        }
        const erpProfile = await verifyErpToken(
          incomingErpToken,
          nextRegisterNumber,
          erpHint.studentName || verifiedMoodleInfo?.fullname || (session.mode === 'live' ? session.name : undefined),
          Boolean(finalLmsToken)
        );
        verifiedErpName = erpProfile.name;
        verifiedErpStudentId = erpProfile.erpStudentId;
        const explicitRegProvided = typeof body.registerNumber === 'string' && body.registerNumber.trim().length > 0;
        if (!explicitRegProvided && session.mode === 'mock') {
          if (erpProfile.registerNumber && isValidPortalId(erpProfile.registerNumber, erpRole)) {
            resolvedRegisterNumber = erpProfile.registerNumber.toUpperCase();
          } else if (erpHint.registerNumber && isValidPortalId(erpHint.registerNumber, erpRole)) {
            resolvedRegisterNumber = erpHint.registerNumber.toUpperCase();
          }
        }
      }

      const oldUserHash = TwoTierCache.hashUserKey(
        JSON.stringify([session.registerNumber, session.name, session.exp])
      );
      cache.clearUser(oldUserHash);

      const resolvedName = (
        verifiedErpName ||
        verifiedMoodleInfo?.fullname ||
        (session.mode === 'live' ? session.name : resolvedRegisterNumber)
      ).slice(0, 100);

      const stored = writeSessionCookie(req, res, {
        registerNumber: resolvedRegisterNumber,
        name: resolvedName,
        mode: 'live',
        erpRole,
        erpToken: finalErpToken || undefined,
        erpStudentId: verifiedErpStudentId ?? (session.mode === 'live' ? session.erpStudentId : undefined),
        lmsToken: finalLmsToken || undefined,
        lmsUserId: verifiedMoodleInfo?.userid ?? (session.mode === 'live' ? session.lmsUserId : undefined),
      });

      res.json({ authenticated: true, user: toPublicUser(stored), warning: partialWarning });
    } catch (err) {
      if (err instanceof LiveUpstreamError) {
        res.status(err.status).json({
          error: err.message,
          code: err.code,
          fieldErrors: err.field ? { [err.field]: err.message } : undefined,
        });
        return;
      }
      const message = err instanceof Error ? err.message : 'Unable to connect portal credentials.';
      res.status(502).json({ error: message });
    }
  });

  // Unified sync across both Moodle LMS and College ERP (refreshes all 6 sections in parallel)
  app.post('/api/portal/sync', async (req, res) => {
    const session = resolveActiveSession(req, res);
    if (!session) {
      res.status(401).json({ error: 'Sign in required.' });
      return;
    }

    const syncBody = (req.body ?? {}) as Record<string, unknown>;
    const rawSyncEndDate = typeof syncBody.endDate === 'string' ? syncBody.endDate.trim() : undefined;
    const effectiveEndDate = normalizeAttendanceEndDate(rawSyncEndDate);
    const todayKey = getTodayLocalDateKey();
    const attendanceCacheKey = effectiveEndDate === todayKey ? 'attendance' : `attendance:${effectiveEndDate}`;

    const userHash = TwoTierCache.hashUserKey(
      JSON.stringify([session.registerNumber, session.name, session.exp])
    );
    const liveConfig = getLiveAdapterConfig();
    const lmsHost = liveConfig.lmsHost ?? 'sathyabama.cognibot.in';
    const erpHost = liveConfig.erpHost ?? 'erp.sathyabama.ac.in';

    type SectionSpec<T> = {
      section: PortalSyncSectionResult['section'];
      cacheKey?: string;
      label: string;
      source: DataOrigin;
      usesErp: boolean;
      mockLoader: (s: StoredSession) => T;
      liveLoader: (s: StoredSession) => Promise<T>;
      validator: (raw: unknown) => T;
      count: (data: T) => number;
    };

    const specs: SectionSpec<unknown>[] = [
      {
        section: 'profile',
        label: 'Student Profile',
        source: session.mode === 'live' && !session.erpToken && session.lmsToken ? 'LMS' : 'ERP',
        usesErp: session.mode === 'mock' || Boolean(session.erpToken),
        mockLoader: (s) => buildMockProfile(s.registerNumber, s.name, s.erpRole ?? 'student'),
        liveLoader: (s) => fetchLiveProfile(s),
        validator: validateProfile,
        count: () => 1,
      },
      {
        section: 'attendance',
        cacheKey: attendanceCacheKey,
        label: 'Attendance',
        source: 'ERP',
        usesErp: true,
        mockLoader: () => buildMockAttendance(effectiveEndDate),
        liveLoader: (s) => fetchLiveAttendance(s, { endDate: effectiveEndDate }),
        validator: validateAttendance,
        count: (d) => (Array.isArray(d) ? d.length : 0),
      },
      {
        section: 'timetable',
        label: 'Timetable',
        source: 'ERP',
        usesErp: true,
        mockLoader: () => buildMockTimetable(),
        liveLoader: (s) => fetchLiveTimetable(s),
        validator: validateTimetable,
        count: (d) => (Array.isArray(d) ? d.length : 0),
      },
      {
        section: 'results',
        label: 'Results & CGPA',
        source: 'ERP',
        usesErp: true,
        mockLoader: () => applyUploadedCaeOverlay(userHash, buildMockResults()),
        liveLoader: async (s) => applyUploadedCaeOverlay(userHash, await fetchLiveResults(s)),
        validator: (raw) => {
          const validated = validateResults(raw);
          return uploadedCaeMarks.has(userHash) ? { ...validated, caeMarksUploaded: true } : validated;
        },
        count: (d) =>
          typeof d === 'object' && d !== null && Array.isArray((d as { semesters?: unknown[] }).semesters)
            ? (d as { semesters: unknown[] }).semesters.length
            : 0,
      },
      {
        section: 'deadlines',
        label: 'Deadlines',
        source:
          session.mode === 'live'
            ? session.erpToken && session.lmsToken
              ? 'ERP + LMS'
              : session.lmsToken
                ? 'LMS'
                : 'ERP'
            : 'ERP + LMS',
        usesErp: false,
        mockLoader: () => buildMockDeadlines().items,
        liveLoader: (s) => fetchLiveDeadlines(s),
        validator: validateDeadlines,
        count: (d) => (Array.isArray(d) ? d.length : 0),
      },
      {
        section: 'notifications',
        label: 'Notifications',
        source:
          session.mode === 'live'
            ? session.erpToken && session.lmsToken
              ? 'ERP + LMS'
              : session.lmsToken
                ? 'LMS'
                : 'ERP'
            : 'ERP + LMS',
        usesErp: false,
        mockLoader: () => buildMockNotifications(),
        liveLoader: (s) => fetchLiveNotifications(s),
        validator: validateNotifications,
        count: (d) => (Array.isArray(d) ? d.length : 0),
      },
    ];

    const lmsStart = Date.now();
    const erpStart = Date.now();

    const sectionResults = await Promise.all(
      specs.map(async (spec): Promise<PortalSyncSectionResult> => {
        try {
          const result = await cache.getOrFetch(
            userHash,
            spec.cacheKey ?? spec.section,
            CACHE_TTL_MS,
            async () => {
              if (spec.usesErp && simulatedErpOutage.has(userHash)) {
                throw new Error('ERP portal did not respond within 5s');
              }
              const raw = session.mode === 'live' ? await spec.liveLoader(session) : spec.mockLoader(session);
              return spec.validator(raw);
            },
            { forceRefresh: true }
          );
          const itemCount = spec.count(result.data);
          return {
            section: spec.section,
            label: spec.label,
            source: spec.source,
            status: result.stale ? 'stale' : 'synced',
            itemCount,
            fetchedAt: result.fetchedAt,
            message: result.warning
              ? result.warning
              : session.mode === 'live'
                ? `Synced live from ${spec.source}`
                : `Refreshed sample ${spec.source} data`,
          };
        } catch (err) {
          return {
            section: spec.section,
            label: spec.label,
            source: spec.source,
            status: 'error',
            itemCount: 0,
            fetchedAt: null,
            message: err instanceof Error ? err.message : `Unable to sync ${spec.label}.`,
          };
        }
      })
    );

    const lmsLatencyMs = Date.now() - lmsStart;
    const erpLatencyMs = Date.now() - erpStart;

    const lmsSections = sectionResults.filter((s) => s.source === 'LMS' || s.source === 'ERP + LMS');
    // Evaluate ERP health strictly from ERP-owned sections so Moodle-only success on combined sections never masks ERP errors.
    const erpPrimarySections = sectionResults.filter((s) => s.source === 'ERP');

    const moodleConnected = session.mode === 'live' ? Boolean(session.lmsToken) : true;
    const erpConnected = session.mode === 'live' ? Boolean(session.erpToken) : true;

    const moodleHasSynced = lmsSections.some((s) => s.status === 'synced');
    const erpHasSynced = erpPrimarySections.some((s) => s.status === 'synced');
    const erpFirstError = erpPrimarySections.find((s) => s.status === 'error' || s.status === 'stale');
    const lmsFirstError = lmsSections.find((s) => s.status === 'error' || s.status === 'stale');

    const report: PortalSyncReport = {
      syncedAt: new Date().toISOString(),
      mode: session.mode,
      moodle: {
        connected: moodleConnected,
        host: lmsHost,
        status: !moodleConnected ? 'disconnected' : moodleHasSynced ? 'synced' : 'error',
        message:
          session.mode === 'mock'
            ? 'Sample Moodle LMS data refreshed. Sign in with your Sathyabama Moodle username and password below for live sync.'
            : !moodleConnected
              ? 'Not connected yet. Sign in with your Sathyabama Moodle LMS username and password below.'
              : moodleHasSynced
                ? `Synced Moodle LMS deadlines & notifications from ${lmsHost}.`
                : lmsFirstError?.message ?? `Unable to sync Moodle LMS (${lmsHost}).`,
        latencyMs: lmsLatencyMs,
      },
      erp: {
        connected: erpConnected,
        host: erpHost,
        status: !erpConnected ? 'disconnected' : erpHasSynced && !simulatedErpOutage.has(userHash) ? 'synced' : 'error',
        message:
          session.mode === 'mock'
            ? simulatedErpOutage.has(userHash)
              ? 'Simulated ERP outage is active — ERP sections fell back to cached copy.'
              : 'Sample College ERP data refreshed. Sign in with your Sathyabama register number and ERP password below for live sync.'
            : !erpConnected
              ? 'Not connected yet. Sign in with your Sathyabama register number and ERP password below to sync attendance, timetable, and CGPA.'
              : erpHasSynced && !simulatedErpOutage.has(userHash)
                ? `Synced attendance, timetable, and results from ${erpHost}.`
                : erpFirstError?.message ?? `Unable to sync College ERP (${erpHost}).`,
        latencyMs: erpLatencyMs,
      },
      sections: sectionResults,
    };

    res.json(report);
  });

  // Resilience toggle: simulate ERP outage so user can verify stale-while-error fallback
  app.post('/api/portal/resilience', (req, res) => {
    const session = resolveActiveSession(req, res);
    if (!session) {
      res.status(401).json({ error: 'Sign in required.' });
      return;
    }
    const userHash = TwoTierCache.hashUserKey(
      JSON.stringify([session.registerNumber, session.name, session.exp])
    );
    const enabled = req.body?.simulateErpOutage;
    if (typeof enabled !== 'boolean') {
      res.status(400).json({ error: 'Expected a boolean simulateErpOutage.' });
      return;
    }
    if (enabled) {
      if (simulatedErpOutage.size >= 2048 && !simulatedErpOutage.has(userHash)) {
        simulatedErpOutage.delete(simulatedErpOutage.values().next().value!);
      }
      simulatedErpOutage.add(userHash);
    } else {
      simulatedErpOutage.delete(userHash);
    }
    res.json({ erpOutageSimulated: enabled });
  });

  // Helper to serve each section independently with validation + two-tier cache
  function registerSection<T>(
    routePath: string,
    sectionKey: string,
    source: 'ERP' | 'LMS' | 'ERP + LMS',
    usesErp: boolean,
    mockLoader: (session: StoredSession) => T,
    liveLoader: (session: StoredSession) => Promise<T>,
    validator: (raw: unknown) => T
  ) {
    app.get(routePath, async (req, res) => {
      const session = resolveActiveSession(req, res);
      if (!session) {
        res.status(401).json({ error: 'Session expired. Please sign in again.' });
        return;
      }
      const userHash = TwoTierCache.hashUserKey(
        JSON.stringify([session.registerNumber, session.name, session.exp])
      );
      const forceRefresh = req.query.refresh === '1';

      try {
        const result = await cache.getOrFetch(
          userHash,
          sectionKey,
          CACHE_TTL_MS,
          async () => {
            if (usesErp && simulatedErpOutage.has(userHash)) {
              throw new Error('ERP portal did not respond within 5s');
            }
            const raw =
              session.mode === 'live' ? await liveLoader(session) : mockLoader(session);
            return validator(raw);
          },
          { forceRefresh }
        );

        const resolvedSource =
          session.mode === 'live' && source === 'ERP + LMS'
            ? session.erpToken && session.lmsToken
              ? 'ERP + LMS'
              : session.lmsToken
                ? 'LMS'
                : 'ERP'
            : session.mode === 'live' && sectionKey === 'profile' && !session.erpToken && session.lmsToken
              ? 'LMS'
              : source;

        const envelope: SectionEnvelope<T> = {
          data: result.data,
          stale: result.stale,
          fetchedAt: result.fetchedAt,
          source: resolvedSource,
          mode: session.mode,
          warning: result.warning,
        };
        res.json(envelope);
      } catch (err) {
        const status = err instanceof LiveUpstreamError ? err.status : 503;
        const message = err instanceof Error ? err.message : 'Unable to fetch section data.';
        res.status(status).json({ error: message, section: sectionKey, source });
      }
    });
  }

  registerSection(
    '/api/portal/profile',
    'profile',
    'ERP',
    true,
    (s) => buildMockProfile(s.registerNumber, s.name, s.erpRole ?? 'student'),
    (s) => fetchLiveProfile(s),
    validateProfile
  );
  app.get('/api/portal/attendance', async (req, res) => {
    const session = resolveActiveSession(req, res);
    if (!session) {
      res.status(401).json({ error: 'Session expired. Please sign in again.' });
      return;
    }
    const rawEndDate = typeof req.query.endDate === 'string' ? req.query.endDate.trim() : undefined;
    if (rawEndDate && !/^\d{4}-\d{2}-\d{2}$/.test(rawEndDate)) {
      res.status(400).json({ error: 'Invalid endDate format. Expected YYYY-MM-DD.' });
      return;
    }
    const effectiveEndDate = normalizeAttendanceEndDate(rawEndDate);
    const todayKey = getTodayLocalDateKey();
    const cacheKey = effectiveEndDate === todayKey ? 'attendance' : `attendance:${effectiveEndDate}`;
    const userHash = TwoTierCache.hashUserKey(
      JSON.stringify([session.registerNumber, session.name, session.exp])
    );
    const forceRefresh = req.query.refresh === '1';

    try {
      const result = await cache.getOrFetch(
        userHash,
        cacheKey,
        CACHE_TTL_MS,
        async () => {
          if (simulatedErpOutage.has(userHash)) {
            throw new Error('ERP portal did not respond within 5s');
          }
          const raw =
            session.mode === 'live'
              ? await fetchLiveAttendance(session, { endDate: effectiveEndDate })
              : buildMockAttendance(effectiveEndDate);
          return validateAttendance(raw);
        },
        { forceRefresh }
      );

      const envelope: SectionEnvelope<ReturnType<typeof validateAttendance>> = {
        data: result.data,
        stale: result.stale,
        fetchedAt: result.fetchedAt,
        source: 'ERP',
        mode: session.mode,
        warning: result.warning,
      };
      res.json(envelope);
    } catch (err) {
      const status = err instanceof LiveUpstreamError ? err.status : 503;
      const message = err instanceof Error ? err.message : 'Unable to fetch attendance data.';
      res.status(status).json({ error: message, section: 'attendance', source: 'ERP' });
    }
  });
  registerSection(
    '/api/portal/timetable',
    'timetable',
    'ERP',
    true,
    () => buildMockTimetable(),
    (s) => fetchLiveTimetable(s),
    validateTimetable
  );
  app.get('/api/portal/results', async (req, res) => {
    const session = resolveActiveSession(req, res);
    if (!session) {
      res.status(401).json({ error: 'Session expired. Please sign in again.' });
      return;
    }
    const userHash = TwoTierCache.hashUserKey(
      JSON.stringify([session.registerNumber, session.name, session.exp])
    );
    const forceRefresh = req.query.refresh === '1';

    try {
      const result = await cache.getOrFetch(
        userHash,
        'results',
        CACHE_TTL_MS,
        async () => {
          if (simulatedErpOutage.has(userHash)) {
            throw new Error('ERP portal did not respond within 5s');
          }
          const raw =
            session.mode === 'live' ? await fetchLiveResults(session) : buildMockResults();
          const validated = validateResults(raw);
          return applyUploadedCaeOverlay(userHash, validated);
        },
        { forceRefresh }
      );

      const envelope: SectionEnvelope<ResultsPayload> = {
        data: applyUploadedCaeOverlay(userHash, result.data),
        stale: result.stale,
        fetchedAt: result.fetchedAt,
        source: 'ERP',
        mode: session.mode,
        warning: result.warning,
      };
      res.json(envelope);
    } catch (err) {
      const status = err instanceof LiveUpstreamError ? err.status : 503;
      const message = err instanceof Error ? err.message : 'Unable to fetch results data.';
      res.status(status).json({ error: message, section: 'results', source: 'ERP' });
    }
  });

  // Upload, pull directly from College ERP, push directly to College ERP, or reset CAE marks
  app.post('/api/portal/cae-marks', async (req, res) => {
    const initialSession = resolveActiveSession(req, res);
    if (!initialSession) {
      res.status(401).json({ error: 'Sign in required to manage CAE marks.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const action =
      body.action === 'reset'
        ? 'reset'
        : body.action === 'erp-pull'
          ? 'erp-pull'
          : 'upload';
    const syncToErp = body.syncToErp === true;
    const requestedSemester =
      typeof body.semester === 'number' && Number.isInteger(body.semester) && body.semester >= 1 && body.semester <= 12
        ? body.semester
        : undefined;

    // Optional inline ERP credentials/token so users can connect & sync directly from MarksView
    const rawErpToken = normalizePastedToken(body.erpToken);
    const erpUsername = typeof body.erpUsername === 'string' ? body.erpUsername.trim() : '';
    const erpPassword = typeof body.erpPassword === 'string' ? body.erpPassword : '';
    const erpRole: ErpUserRole = body.erpRole ? parseErpRole(body.erpRole) : (initialSession.erpRole ?? 'student');
    const regInput =
      typeof body.registerNumber === 'string' && body.registerNumber.trim()
        ? body.registerNumber.trim()
        : initialSession.registerNumber;
    const supplyingInlineErpAuth = Boolean(rawErpToken || erpUsername || erpPassword);

    let activeSession: StoredSession = initialSession;
    let upgradedUser: ReturnType<typeof toPublicUser> | undefined;

    try {
      if (supplyingInlineErpAuth) {
        const ip = req.ip || 'local';
        if (!checkLoginRateLimit(ip)) {
          res.status(429).json({ error: 'Too many ERP sign-in attempts. Please wait a minute and try again.' });
          return;
        }
        if (!isValidPortalId(regInput, erpRole)) {
          res.status(400).json({ error: 'Enter a valid Sathyabama register number or staff ID.' });
          return;
        }
        let verifiedToken = rawErpToken;
        let verifiedName: string | undefined;
        let verifiedStudentId: string | undefined;

        if (verifiedToken) {
          if (verifiedToken.length < 8 || verifiedToken.length > MAX_TOKEN_LENGTH) {
            res.status(400).json({ error: `ERP Access-Token must be 8–${MAX_TOKEN_LENGTH} characters.` });
            return;
          }
          const erpProfile = await verifyErpToken(
            verifiedToken,
            regInput.toUpperCase(),
            initialSession.mode === 'live' ? initialSession.name : undefined,
            Boolean(initialSession.mode === 'live' && initialSession.lmsToken)
          );
          verifiedName = erpProfile.name;
          verifiedStudentId = erpProfile.erpStudentId;
        } else {
          const effectiveUser = erpUsername || regInput;
          if (!effectiveUser || effectiveUser.length > 150) {
            res.status(400).json({ error: 'Enter your College ERP username or register number.' });
            return;
          }
          if (!erpPassword) {
            res.status(400).json({ error: 'Enter your College ERP password.' });
            return;
          }
          if (erpPassword.length > 256) {
            res.status(400).json({ error: 'Password exceeds maximum allowed length.' });
            return;
          }
          const exchanged = await exchangeErpCredentialsForToken(effectiveUser, erpPassword, { role: erpRole });
          verifiedToken = exchanged.token;
          verifiedName = exchanged.studentName;
          verifiedStudentId = exchanged.studentId;
        }

        const oldHash = TwoTierCache.hashUserKey(
          JSON.stringify([initialSession.registerNumber, initialSession.name, initialSession.exp])
        );
        const existingCustom = uploadedCaeMarks.get(oldHash);
        cache.clearUser(oldHash);
        uploadedCaeMarks.delete(oldHash);

        activeSession = writeSessionCookie(req, res, {
          registerNumber: regInput.toUpperCase(),
          name: (verifiedName || (initialSession.mode === 'live' ? initialSession.name : regInput.toUpperCase())).slice(
            0,
            100
          ),
          mode: 'live',
          erpRole,
          erpToken: verifiedToken,
          erpStudentId: verifiedStudentId,
          lmsToken: initialSession.mode === 'live' ? initialSession.lmsToken : undefined,
          lmsUserId: initialSession.mode === 'live' ? initialSession.lmsUserId : undefined,
        });
        upgradedUser = toPublicUser(activeSession);

        if (existingCustom && existingCustom.length > 0 && action === 'upload') {
          const newHash = TwoTierCache.hashUserKey(
            JSON.stringify([activeSession.registerNumber, activeSession.name, activeSession.exp])
          );
          uploadedCaeMarks.set(newHash, existingCustom);
        }
      }

      const userHash = TwoTierCache.hashUserKey(
        JSON.stringify([activeSession.registerNumber, activeSession.name, activeSession.exp])
      );

      let erpSync:
        | {
            direction: 'pull' | 'push';
            attempted: boolean;
            synced: boolean;
            host: string;
            syncedAt: string;
            subjectCount: number;
            message: string;
          }
        | undefined;

      if (action === 'reset') {
        uploadedCaeMarks.delete(userHash);
      } else if (action === 'erp-pull') {
        const mode: 'replace' | 'merge' = body.mode === 'merge' ? 'merge' : 'replace';
        if (activeSession.mode !== 'live' || !activeSession.erpToken) {
          res.status(400).json({
            error:
              'Connect your College ERP account with your register number and ERP password to pull CAE marks directly from erp.sathyabama.ac.in.',
          });
          return;
        }
        const pulled = await fetchLiveCaeMarksDirect(activeSession, { semester: requestedSemester });
        const validatedPulled = validateCaeMarks(pulled.marks);
        if (validatedPulled.length === 0) {
          res.status(404).json({
            error: `Connected to ${pulled.host}, but no published CAE marks were returned for ${activeSession.registerNumber} yet.`,
          });
          return;
        }
        const existingMarks = mode === 'merge' ? (uploadedCaeMarks.get(userHash) ?? []) : [];
        const nextMarks = mergeCaeMarks(existingMarks, validatedPulled, mode);
        if (uploadedCaeMarks.size >= 2048 && !uploadedCaeMarks.has(userHash)) {
          const oldestKey = uploadedCaeMarks.keys().next().value;
          if (oldestKey) uploadedCaeMarks.delete(oldestKey);
        }
        uploadedCaeMarks.set(userHash, nextMarks);
        erpSync = {
          direction: 'pull',
          attempted: true,
          synced: true,
          host: pulled.host,
          syncedAt: pulled.syncedAt,
          subjectCount: validatedPulled.length,
          message: `Imported ${validatedPulled.length} CAE subject record${validatedPulled.length === 1 ? '' : 's'} directly from ${pulled.host}.`,
        };
      } else {
        const mode: 'replace' | 'merge' = body.mode === 'merge' ? 'merge' : 'replace';
        const validatedMarks = validateCaeMarks(body.marks);
        if (validatedMarks.length === 0) {
          res.status(400).json({ error: 'Provide at least one valid subject CAE mark record.' });
          return;
        }

        let existingMarks: SubjectCaeMark[] = [];
        if (mode === 'merge') {
          const prevCustom = uploadedCaeMarks.get(userHash);
          if (prevCustom) {
            existingMarks = prevCustom;
          } else {
            try {
              const currentResults = await cache.getOrFetch(
                userHash,
                'results',
                CACHE_TTL_MS,
                async () => {
                  const raw =
                    activeSession.mode === 'live' ? await fetchLiveResults(activeSession) : buildMockResults();
                  return validateResults(raw);
                }
              );
              existingMarks = currentResults.data.caeMarks ?? [];
            } catch {
              existingMarks = [];
            }
          }
        }

        const nextMarks = mergeCaeMarks(existingMarks, validatedMarks, mode);
        if (uploadedCaeMarks.size >= 2048 && !uploadedCaeMarks.has(userHash)) {
          const oldestKey = uploadedCaeMarks.keys().next().value;
          if (oldestKey) uploadedCaeMarks.delete(oldestKey);
        }
        uploadedCaeMarks.set(userHash, nextMarks);

        if (syncToErp) {
          const liveConfig = getLiveAdapterConfig();
          const host = liveConfig.erpHost ?? 'erp.sathyabama.ac.in';
          if (activeSession.mode === 'live' && activeSession.erpToken) {
            erpSync = await uploadLiveCaeMarksToErp(activeSession, validatedMarks, {
              semester: requestedSemester,
              mode,
            });
          } else {
            erpSync = {
              direction: 'push',
              attempted: false,
              synced: false,
              host,
              syncedAt: new Date().toISOString(),
              subjectCount: validatedMarks.length,
              message: `Applied ${validatedMarks.length} subject record${validatedMarks.length === 1 ? '' : 's'} to your dashboard. Sign in under the ERP Portal Direct tab to push directly to ${host}.`,
            };
          }
        }
      }

      // Refresh cached results payload with the updated CAE marks
      let basePayload: ResultsPayload;
      try {
        const result = await cache.getOrFetch(
          userHash,
          'results',
          CACHE_TTL_MS,
          async () => {
            const raw =
              activeSession.mode === 'live' ? await fetchLiveResults(activeSession) : buildMockResults();
            return validateResults(raw);
          },
          { forceRefresh: action === 'reset' }
        );
        basePayload = result.data;
      } catch {
        // Allow uploading CAE marks even if live ERP results endpoint is unavailable
        basePayload = {
          semesters: [],
          currentSemester: requestedSemester ?? 1,
          currentCourses: [],
          caeMarks: [],
          caeHistory: [],
        };
      }

      const nextPayload: ResultsPayload =
        action === 'reset'
          ? { ...basePayload, caeMarksUploaded: false, caeErpSync: undefined }
          : {
              ...applyUploadedCaeOverlay(userHash, basePayload),
              ...(erpSync ? { caeErpSync: erpSync } : {}),
            };

      const envelope: SectionEnvelope<ResultsPayload> & {
        erpSync?: typeof erpSync;
        user?: ReturnType<typeof toPublicUser>;
      } = {
        data: nextPayload,
        stale: false,
        fetchedAt: new Date().toISOString(),
        source: 'ERP',
        mode: activeSession.mode,
        ...(erpSync ? { erpSync } : {}),
        ...(upgradedUser ? { user: upgradedUser } : {}),
      };
      res.json(envelope);
    } catch (err) {
      if (err instanceof LiveUpstreamError) {
        res.status(err.status).json({ error: err.message, code: err.code });
        return;
      }
      if (err instanceof SchemaValidationError) {
        res.status(400).json({ error: err.message });
        return;
      }
      const message = err instanceof Error ? err.message : 'Unable to save CAE marks data.';
      res.status(400).json({ error: message });
    }
  });
  registerSection(
    '/api/portal/deadlines',
    'deadlines',
    'ERP + LMS',
    false,
    () => buildMockDeadlines().items,
    (s) => fetchLiveDeadlines(s),
    validateDeadlines
  );
  registerSection(
    '/api/portal/notifications',
    'notifications',
    'ERP + LMS',
    false,
    () => buildMockNotifications(),
    (s) => fetchLiveNotifications(s),
    validateNotifications
  );

  // Unknown API routes return clean JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use(
    (err: { status?: number }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
      const status = err.status === 413 ? 413 : err.status === 400 ? 400 : 500;
      res.status(status).json({
        error:
          status === 413
            ? 'Request too large.'
            : status === 400
              ? 'Invalid JSON request.'
              : 'Internal server error.',
      });
    }
  );
  return app;
}

async function startServer() {
  const app = createApp();
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV === 'production' || process.argv.includes('--production')) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`SIST Student Portal running at http://0.0.0.0:${PORT}`);
  });
}

if (
  !process.env.VERCEL &&
  !process.env.VITEST &&
  !process.env.DISABLE_AUTO_START &&
  !process.env.NODE_TEST_CONTEXT &&
  !process.argv.includes('--test')
) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

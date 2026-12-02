import {
  checkLoginRateLimit,
  clearSessionCookie,
  decryptSession,
  encryptSession,
  isSameOriginPost,
  isSessionSecretConfigured,
  parseCookies,
  readSession,
  toPublicUser,
  writeSessionCookie,
  type StoredSession,
} from '../server/session';
import type { Request, Response } from 'express';

export const SESSION_DURATION_MS = 8 * 60 * 60 * 1000; // 8 hours

export {
  checkLoginRateLimit,
  clearSessionCookie,
  decryptSession,
  encryptSession,
  isSameOriginPost,
  isSessionSecretConfigured,
  parseCookies,
  readSession,
  toPublicUser,
  writeSessionCookie,
  type StoredSession,
};

/**
 * Renews an active, verified session for another 8-hour window without ever storing
 * reusable university passwords in cookies, databases, or browser storage.
 */
export function renewSessionCookie(
  req: Request,
  res: Response,
  current: StoredSession
): StoredSession {
  return writeSessionCookie(req, res, {
    registerNumber: current.registerNumber,
    name: current.name,
    mode: current.mode,
    erpRole: current.erpRole,
    erpToken: current.erpToken,
    erpStudentId: current.erpStudentId,
    lmsToken: current.lmsToken,
    lmsUserId: current.lmsUserId,
  });
}

/**
 * Removes only the LMS token/userId from an active session while keeping the ERP session intact.
 */
export function stripLmsFromSession(
  req: Request,
  res: Response,
  current: StoredSession
): StoredSession {
  return writeSessionCookie(req, res, {
    registerNumber: current.registerNumber,
    name: current.name,
    mode: current.mode,
    erpRole: current.erpRole,
    erpToken: current.erpToken,
    erpStudentId: current.erpStudentId,
    lmsToken: undefined,
    lmsUserId: undefined,
  });
}

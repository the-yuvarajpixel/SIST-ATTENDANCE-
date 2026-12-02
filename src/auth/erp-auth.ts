import { extractErpAccessToken } from '../core/erpTokenHelper';
import { LiveUpstreamError } from '../core/liveParsers';
import type { DataSourceMode, ErpUserRole } from '../core/types';
import {
  exchangeErpCredentialsForToken,
  verifyErpToken,
} from '../server/liveAdapters';
import { buildMockProfile } from '../server/mockData';

const PORTAL_ID_REGEX = /^[A-Za-z0-9_-]{4,20}$/;
const STAFF_EMAIL_REGEX = /^[A-Za-z0-9._%+-]{2,64}@[A-Za-z0-9.-]{2,80}\.[A-Za-z]{2,12}$/;
const MAX_TOKEN_LENGTH = 1500;

export interface ErpAuthRequest {
  registerNumber?: string;
  password?: string;
  erpToken?: string;
  name?: string;
  mode?: DataSourceMode | 'demo';
  erpRole?: ErpUserRole;
  keepSignedIn?: boolean;
}

export interface ErpAuthResult {
  registerNumber: string;
  name: string;
  mode: DataSourceMode;
  erpRole: ErpUserRole;
  erpToken: string;
  erpStudentId?: string;
}

export class AuthValidationError extends Error {
  readonly status: number;
  readonly fieldErrors?: Record<string, string>;

  constructor(message: string, status = 400, fieldErrors?: Record<string, string>) {
    super(message);
    this.name = 'AuthValidationError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export function isValidErpId(id: string, role: ErpUserRole): boolean {
  if (PORTAL_ID_REGEX.test(id)) return true;
  return role === 'staff' && STAFF_EMAIL_REGEX.test(id);
}

/**
 * Authorized Sathyabama ERP authentication adapter.
 * - Validates input strictly before contacting upstream.
 * - Never treats an HTTP 200 response alone as authentication success; verifies identity via token/profile validation.
 * - Never logs, stores, or returns plaintext university passwords.
 * - Supports explicit demo mode when requested or when live ERP credentials cannot be verified.
 */
export async function authenticateErp(input: ErpAuthRequest): Promise<ErpAuthResult> {
  const role: ErpUserRole =
    input.erpRole === 'staff' ||
    input.erpRole === 'new-admission' ||
    input.erpRole === 'parent'
      ? input.erpRole
      : 'student';

  const requestedMode: DataSourceMode =
    input.mode === 'live' ? 'live' : 'mock';

  const rawReg = typeof input.registerNumber === 'string' ? input.registerNumber.trim() : '';
  const displayName = typeof input.name === 'string' ? input.name.trim() : '';
  const rawPassword = typeof input.password === 'string' ? input.password : '';
  let erpToken =
    typeof input.erpToken === 'string'
      ? input.erpToken.trim().replace(/^["']+|["']+$/g, '').trim()
      : '';

  if (displayName.length > 100) {
    throw new AuthValidationError('Display name must be at most 100 characters.', 400, {
      name: 'Display name must be at most 100 characters.',
    });
  }

  const extractedHint = erpToken ? extractErpAccessToken(erpToken) : null;
  if (extractedHint?.token) {
    erpToken = extractedHint.token;
  }

  let registerNumber =
    rawReg ||
    (extractedHint?.registerNumber && isValidErpId(extractedHint.registerNumber, role)
      ? extractedHint.registerNumber
      : '');

  const fieldErrors: Record<string, string> = {};
  if (!registerNumber && !(requestedMode === 'live' && erpToken)) {
    fieldErrors.registerNumber = 'Enter your Sathyabama register number (e.g. 42110482).';
  } else if (registerNumber && !isValidErpId(registerNumber, role)) {
    fieldErrors.registerNumber = 'Register number must be 4–20 alphanumeric characters without spaces.';
  }

  if (requestedMode === 'live') {
    if (!erpToken && !rawPassword) {
      fieldErrors.password = 'Enter your Sathyabama ERP password or paste a verified ERP Access-Token.';
    }
    if (rawPassword.length > 256) {
      fieldErrors.password = 'Password exceeds maximum allowed length.';
    }
    if (erpToken && (erpToken.length < 8 || erpToken.length > MAX_TOKEN_LENGTH)) {
      fieldErrors.erpToken = `ERP Access-Token must be 8–${MAX_TOKEN_LENGTH} characters.`;
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    throw new AuthValidationError('Please fix the highlighted fields.', 400, fieldErrors);
  }

  if (requestedMode === 'mock') {
    const profile = buildMockProfile(registerNumber || '42110482', displayName || undefined, role);
    return {
      registerNumber: profile.registerNumber,
      name: profile.name,
      mode: 'mock',
      erpRole: role,
      erpToken: 'mock-erp-session',
    };
  }

  // Live Sathyabama ERP authentication: exchange credentials or verify Access-Token
  let verifiedName: string | undefined;
  let verifiedStudentId: string | undefined;

  if (!erpToken) {
    const exchanged = await exchangeErpCredentialsForToken(registerNumber, rawPassword, { role });
    if (!exchanged.token) {
      throw new LiveUpstreamError(
        401,
        'ERP server did not confirm an authenticated session token.',
        { code: 'erp_auth_failed' }
      );
    }
    erpToken = exchanged.token;
    verifiedName = exchanged.studentName;
    verifiedStudentId = exchanged.studentId;
  } else {
    const profile = await verifyErpToken(
      erpToken,
      (registerNumber || 'STUDENT').toUpperCase(),
      displayName || extractedHint?.studentName,
      false
    );
    verifiedName = profile.name;
    verifiedStudentId = profile.erpStudentId;
    if (!registerNumber && profile.registerNumber && isValidErpId(profile.registerNumber, role)) {
      registerNumber = profile.registerNumber;
    } else if (!registerNumber && verifiedStudentId && isValidErpId(verifiedStudentId, role)) {
      registerNumber = verifiedStudentId;
    } else if (!registerNumber) {
      registerNumber = 'ERPUSER';
    }
  }

  return {
    registerNumber: registerNumber.toUpperCase(),
    name: (displayName || verifiedName || extractedHint?.studentName || registerNumber).slice(0, 100),
    mode: 'live',
    erpRole: role,
    erpToken,
    erpStudentId: verifiedStudentId,
  };
}

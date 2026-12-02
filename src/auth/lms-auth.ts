import { LiveUpstreamError } from '../core/liveParsers';
import {
  exchangeMoodleCredentialsForToken,
  verifyMoodleToken,
} from '../server/liveAdapters';
import { AuthValidationError } from './erp-auth';

const MAX_TOKEN_LENGTH = 1500;

export interface LmsAuthRequest {
  username?: string;
  password?: string;
  lmsToken?: string;
  mode?: 'mock' | 'live';
}

export interface LmsAuthResult {
  lmsToken: string;
  lmsUserId?: number;
  fullname: string;
}

/**
 * Authorized Sathyabama Moodle LMS (sathyabama.cognibot.in) authentication adapter.
 * Keeps LMS sessions completely isolated from ERP sessions and never persists passwords.
 */
export async function authenticateLms(
  input: LmsAuthRequest,
  fallbackRegisterNumber: string
): Promise<LmsAuthResult> {
  const mode = input.mode === 'live' ? 'live' : 'mock';
  const username =
    typeof input.username === 'string' && input.username.trim()
      ? input.username.trim()
      : fallbackRegisterNumber;
  const password = typeof input.password === 'string' ? input.password : '';
  let lmsToken =
    typeof input.lmsToken === 'string'
      ? input.lmsToken.trim().replace(/^["']+|["']+$/g, '').trim()
      : '';

  if (mode === 'mock') {
    if (!username || username.length > 150) {
      throw new AuthValidationError('Enter your LMS username or register number.', 400, {
        username: 'Enter a valid LMS username or register number.',
      });
    }
    return {
      lmsToken: 'mock-lms-token',
      lmsUserId: 1042,
      fullname: username.toUpperCase(),
    };
  }

  const fieldErrors: Record<string, string> = {};
  if (!lmsToken && !password) {
    fieldErrors.password = 'Enter your Moodle LMS password or paste your Moodle web-service token.';
  }
  if (!lmsToken && (!username || username.length > 150)) {
    fieldErrors.username = 'Enter a valid Moodle LMS username.';
  }
  if (password.length > 256) {
    fieldErrors.password = 'Password exceeds maximum allowed length.';
  }
  if (lmsToken && (lmsToken.length < 8 || lmsToken.length > MAX_TOKEN_LENGTH)) {
    fieldErrors.lmsToken = `Moodle LMS token must be 8–${MAX_TOKEN_LENGTH} characters.`;
  }

  if (Object.keys(fieldErrors).length > 0) {
    throw new AuthValidationError('Please fix the highlighted LMS fields.', 400, fieldErrors);
  }

  if (!lmsToken) {
    lmsToken = await exchangeMoodleCredentialsForToken(username, password);
  }

  const siteInfo = await verifyMoodleToken(lmsToken);
  if (!siteInfo || typeof siteInfo.userid !== 'number') {
    throw new LiveUpstreamError(
      401,
      'Moodle LMS did not confirm an authenticated user identity.',
      { code: 'lms_auth_failed' }
    );
  }

  return {
    lmsToken,
    lmsUserId: siteInfo.userid,
    fullname: siteInfo.fullname,
  };
}

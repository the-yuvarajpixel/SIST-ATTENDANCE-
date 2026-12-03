import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';

process.env.DISABLE_AUTO_START = '1';
process.env.SESSION_SECRET = 'unit-test-secret-key-for-sist-portal-32chars!';

import { createApp } from '../../server';
import { encryptSession } from '../auth/session';

async function startTestServer() {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  return {
    baseUrl,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

function extractCookieHeader(res: Response): string {
  const setCookies =
    typeof res.headers.getSetCookie === 'function'
      ? res.headers.getSetCookie()
      : res.headers.get('set-cookie')
        ? [res.headers.get('set-cookie')!]
        : [];
  return setCookies.map((c) => c.split(';')[0]).join('; ');
}

test('unauthorized data requests are strictly rejected with HTTP 401', async () => {
  const srv = await startTestServer();
  try {
    const endpoints = [
      '/api/student/profile',
      '/api/attendance',
      '/api/marks',
      '/api/results',
      '/api/fees',
      '/api/lms/courses',
      '/api/lms/assignments',
      '/api/lms/download/res-cd-u1-notes',
    ];
    for (const ep of endpoints) {
      const res = await fetch(`${srv.baseUrl}${ep}`);
      assert.equal(res.status, 401, `Expected 401 on ${ep}, got ${res.status}`);
    }

    const sessionRes = await fetch(`${srv.baseUrl}/api/auth/session`);
    assert.equal(sessionRes.status, 200);
    const sessionBody = (await sessionRes.json()) as { authenticated: boolean; user: unknown };
    assert.equal(sessionBody.authenticated, false);
    assert.equal(sessionBody.user, null);
  } finally {
    await srv.close();
  }
});

test('invalid authentication input returns 400 and never leaks credentials in cookie or response', async () => {
  const srv = await startTestServer();
  try {
    const badRes = await fetch(`${srv.baseUrl}/api/auth/erp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: srv.baseUrl },
      body: JSON.stringify({ registerNumber: '!!', mode: 'demo' }),
    });
    assert.equal(badRes.status, 400);

    const liveNoPwd = await fetch(`${srv.baseUrl}/api/auth/erp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: srv.baseUrl },
      body: JSON.stringify({ registerNumber: '42110482', mode: 'live' }),
    });
    assert.equal(liveNoPwd.status, 400);

    const okRes = await fetch(`${srv.baseUrl}/api/auth/erp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: srv.baseUrl },
      body: JSON.stringify({
        registerNumber: '42110482',
        password: 'SuperSecretPassword!99',
        mode: 'demo',
      }),
    });
    assert.equal(okRes.status, 200);
    const rawBody = await okRes.text();
    const rawCookies = okRes.headers.get('set-cookie') ?? '';
    assert.equal(rawBody.includes('SuperSecretPassword!99'), false);
    assert.equal(rawCookies.includes('SuperSecretPassword!99'), false);
    assert.match(rawCookies, /HttpOnly/i);
    assert.match(rawCookies, /SameSite=Lax/i);
  } finally {
    await srv.close();
  }
});

test('cross-account isolation: two student sessions get isolated profiles and cannot leak across accounts', async () => {
  const srv = await startTestServer();
  try {
    const loginA = await fetch(`${srv.baseUrl}/api/auth/erp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: srv.baseUrl },
      body: JSON.stringify({ registerNumber: '42110001', name: 'Student Alpha', mode: 'demo' }),
    });
    assert.equal(loginA.status, 200);
    const cookieA = extractCookieHeader(loginA);

    const loginB = await fetch(`${srv.baseUrl}/api/auth/erp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: srv.baseUrl },
      body: JSON.stringify({ registerNumber: '42110002', name: 'Student Beta', mode: 'demo' }),
    });
    assert.equal(loginB.status, 200);
    const cookieB = extractCookieHeader(loginB);

    const [profA, profB] = await Promise.all([
      fetch(`${srv.baseUrl}/api/student/profile`, { headers: { Cookie: cookieA } }).then((r) => r.json()),
      fetch(`${srv.baseUrl}/api/student/profile`, { headers: { Cookie: cookieB } }).then((r) => r.json()),
    ]);

    assert.equal(profA.data.registerNumber, '42110001');
    assert.equal(profA.data.name, 'Student Alpha');
    assert.equal(profB.data.registerNumber, '42110002');
    assert.equal(profB.data.name, 'Student Beta');
  } finally {
    await srv.close();
  }
});

test('expired session cookie is rejected with 401 and renewable refresh rotates expiration', async () => {
  const srv = await startTestServer();
  try {
    const expiredCookie = encryptSession({
      registerNumber: '42110482',
      name: 'Expired User',
      mode: 'mock',
      erpToken: 'mock-erp-session',
      exp: Date.now() - 10_000,
    });
    const expiredRes = await fetch(`${srv.baseUrl}/api/student/profile`, {
      headers: { Cookie: `sist_portal_session=${expiredCookie}` },
    });
    assert.equal(expiredRes.status, 401);

    const loginRes = await fetch(`${srv.baseUrl}/api/auth/erp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: srv.baseUrl },
      body: JSON.stringify({ registerNumber: '42110482', mode: 'demo' }),
    });
    const cookie = extractCookieHeader(loginRes);

    const refreshRes = await fetch(`${srv.baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: cookie, Origin: srv.baseUrl },
    });
    assert.equal(refreshRes.status, 200);
    const refreshJson = (await refreshRes.json()) as { refreshed: boolean; expiresAt: string };
    assert.equal(refreshJson.refreshed, true);
    assert.ok(Date.parse(refreshJson.expiresAt) > Date.now());
  } finally {
    await srv.close();
  }
});

test('LMS disconnect keeps ERP session alive, blocks LMS routes, and download blocks traversal & never exposes tokens', async () => {
  const srv = await startTestServer();
  try {
    const loginRes = await fetch(`${srv.baseUrl}/api/auth/erp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: srv.baseUrl },
      body: JSON.stringify({ registerNumber: '42110482', mode: 'demo' }),
    });
    assert.equal(loginRes.status, 200);
    const cookie = extractCookieHeader(loginRes);

    // Authorized course listing has token-free download paths
    const coursesRes = await fetch(`${srv.baseUrl}/api/lms/courses`, { headers: { Cookie: cookie } });
    assert.equal(coursesRes.status, 200);
    const coursesPayload = (await coursesRes.json()) as {
      data: { courses: Array<{ units: Array<{ resources: Array<{ downloadPath: string }> }> }> };
    };
    const firstPath = coursesPayload.data.courses[0].units[0].resources[0].downloadPath;
    assert.equal(firstPath.includes('token'), false);
    assert.match(firstPath, /^\/api\/lms\/download\/[A-Za-z0-9_-]+$/);

    // Authorized download works
    const dlOk = await fetch(`${srv.baseUrl}${firstPath}`, { headers: { Cookie: cookie } });
    assert.equal(dlOk.status, 200);
    assert.equal(dlOk.headers.get('x-content-type-options'), 'nosniff');

    // Path traversal / invalid IDs rejected
    const dlBad = await fetch(`${srv.baseUrl}/api/lms/download/..%2F..%2Fetc%2Fpasswd`, {
      headers: { Cookie: cookie },
    });
    assert.equal(dlBad.status, 404);

    // Disconnect LMS only
    const discRes = await fetch(`${srv.baseUrl}/api/auth/lms/disconnect`, {
      method: 'POST',
      headers: { Cookie: cookie, Origin: srv.baseUrl },
    });
    assert.equal(discRes.status, 200);
    const updatedCookie = extractCookieHeader(discRes);

    // ERP still works, LMS blocked with 403
    const erpRes = await fetch(`${srv.baseUrl}/api/student/profile`, { headers: { Cookie: updatedCookie } });
    assert.equal(erpRes.status, 200);
    const lmsBlocked = await fetch(`${srv.baseUrl}/api/lms/courses`, { headers: { Cookie: updatedCookie } });
    assert.equal(lmsBlocked.status, 403);

    // Reconnect LMS
    const reconRes = await fetch(`${srv.baseUrl}/api/auth/lms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: updatedCookie, Origin: srv.baseUrl },
      body: JSON.stringify({ username: '42110482', mode: 'demo' }),
    });
    assert.equal(reconRes.status, 200);
    const reconCookie = extractCookieHeader(reconRes);
    const lmsRestored = await fetch(`${srv.baseUrl}/api/lms/courses`, { headers: { Cookie: reconCookie } });
    assert.equal(lmsRestored.status, 200);
  } finally {
    await srv.close();
  }
});

test('cross-origin POST requests are rejected with 403 CSRF protection', async () => {
  const srv = await startTestServer();
  try {
    const res = await fetch(`${srv.baseUrl}/api/auth/erp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' },
      body: JSON.stringify({ registerNumber: '42110482', mode: 'demo' }),
    });
    assert.equal(res.status, 403);
  } finally {
    await srv.close();
  }
});

test('read-only ERP policy rejects syncToErp write attempts with HTTP 403', async () => {
  const srv = await startTestServer();
  try {
    const loginRes = await fetch(`${srv.baseUrl}/api/auth/erp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: srv.baseUrl },
      body: JSON.stringify({ registerNumber: '42110482', mode: 'demo' }),
    });
    assert.equal(loginRes.status, 200);
    const cookie = extractCookieHeader(loginRes);

    const writeRes = await fetch(`${srv.baseUrl}/api/portal/cae-marks`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        Origin: srv.baseUrl,
      },
      body: JSON.stringify({
        syncToErp: true,
        marks: [
          {
            courseCode: 'SCSA1601',
            courseName: 'Computer Networks',
            credits: 4,
            cae1: 45,
            cae1Max: 50,
            cae2: 45,
            cae2Max: 50,
            internalBonus: 9,
            internalBonusMax: 10,
            internalTotal: 45,
            internalMax: 50,
            standing: 'strong',
          },
        ],
      }),
    });
    assert.equal(writeRes.status, 403);
    const body = (await writeRes.json()) as { code?: string; error?: string };
    assert.equal(body.code, 'read_only_erp_policy');
    assert.match(body.error ?? '', /read-only/i);
  } finally {
    await srv.close();
  }
});

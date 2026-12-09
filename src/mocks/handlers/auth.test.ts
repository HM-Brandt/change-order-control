import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { LoginRejectedError, RefreshRejectedError, login, refreshTokens } from '@/auth/authApi';
import { createAuthHandlers, mockCredentials } from '@/mocks';
import { mockAccessToken } from '@/mocks/fixtures/auth';
import type { AuthResponse } from '@/types';

// 12.4: the mock of POST /api/auth/login and /api/auth/refresh used by the e2e "mock API" mode.
// Checked at the HTTP level (status, content type, body) and through the app's own authApi, the
// code the dev sign-in page and the refresh coordinator call.

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
// A new handler set per test: the token counter starts again at 1.
beforeEach(() => server.resetHandlers(...createAuthHandlers()));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const ORIGIN = 'http://localhost';

/** Decodes one base64url segment of a JWT as JSON. */
function decodeSegment(segment: string): unknown {
  const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '='));
  return JSON.parse(
    new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0))),
  );
}

/**
 * 14.1: the n-th access token of the mock is an unsigned JWT
 * `base64url(header).base64url(payload).mock-signature-<n>` whose `sub` is the mock email.
 */
const mockToken = (n: number) =>
  expect.stringMatching(new RegExp(String.raw`^[\w-]+\.[\w-]+\.mock-signature-${n}$`));

function post(path: string, body?: unknown, origin = ORIGIN): Promise<Response> {
  return fetch(`${origin}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe('mockCredentials', () => {
  it('is the dev sign-in user of the e2e tests', () => {
    expect(mockCredentials).toEqual({ email: 'boss@example.com', password: 'e2e-password' });
  });
});

describe('createAuthHandlers: POST /api/auth/login', () => {
  it('with mockCredentials answers 200 with the first pair of tokens and userId "1"', async () => {
    const response = await post('/api/auth/login', mockCredentials);

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('application/json');
    expect((await response.json()) as AuthResponse).toEqual({
      token: mockToken(1),
      refreshToken: 'mock-refresh-1',
      userId: '1',
    });
  });

  it('answers on any origin (VITE_GATEWAY_URL set or empty)', async () => {
    const response = await post('/api/auth/login', mockCredentials, 'https://gateway.example.com');
    expect(response.status).toBe(200);
  });

  it('issues a new pair on every successful login', async () => {
    await post('/api/auth/login', mockCredentials);
    const second = (await (await post('/api/auth/login', mockCredentials)).json()) as AuthResponse;
    expect(second).toEqual({
      token: mockToken(2),
      refreshToken: 'mock-refresh-2',
      userId: '1',
    });
  });

  it.each([
    ['a wrong password', { email: mockCredentials.email, password: 'wrong' }],
    ['a wrong email', { email: 'manager@example.com', password: mockCredentials.password }],
    [
      'the email in another case',
      { email: 'BOSS@example.com', password: mockCredentials.password },
    ],
    ['no password', { email: mockCredentials.email }],
    ['an empty body', {}],
  ])('with %s answers 401 text/plain "Invalid email or password" (D6)', async (_, body) => {
    const response = await post('/api/auth/login', body);

    expect(response.status).toBe(401);
    expect(response.headers.get('content-type')).toContain('text/plain');
    expect(await response.text()).toBe('Invalid email or password');
  });

  it('with no body at all answers 401 too', async () => {
    const response = await post('/api/auth/login');
    expect(response.status).toBe(401);
    expect(await response.text()).toBe('Invalid email or password');
  });

  it('a rejected login does not use up a token number', async () => {
    await post('/api/auth/login', { email: mockCredentials.email, password: 'wrong' });
    const ok = (await (await post('/api/auth/login', mockCredentials)).json()) as AuthResponse;
    expect(ok.token).toEqual(mockToken(1));
  });

  it("through the app's authApi: valid credentials give the tokens", async () => {
    await expect(login(mockCredentials.email, mockCredentials.password)).resolves.toEqual({
      token: mockToken(1),
      refreshToken: 'mock-refresh-1',
    });
  });

  it("through the app's authApi: invalid credentials are a LoginRejectedError 401 with the gateway text", async () => {
    const error = await login(mockCredentials.email, 'wrong').catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(LoginRejectedError);
    expect((error as LoginRejectedError).status).toBe(401);
    expect((error as LoginRejectedError).message).toBe('Invalid email or password');
  });
});

describe('createAuthHandlers: POST /api/auth/refresh', () => {
  it('with a refreshToken answers 200 with the next pair of tokens', async () => {
    const first = (await (await post('/api/auth/login', mockCredentials)).json()) as AuthResponse;

    const response = await post('/api/auth/refresh', { refreshToken: first.refreshToken });

    expect(response.status).toBe(200);
    expect((await response.json()) as AuthResponse).toEqual({
      token: mockToken(2),
      refreshToken: 'mock-refresh-2',
      userId: '1',
    });
  });

  it.each([
    ['no refreshToken', {}],
    ['an empty refreshToken', { refreshToken: '' }],
    ['a refreshToken that is not a string', { refreshToken: 42 }],
  ])('with %s answers 401 text/plain "Invalid refresh token"', async (_, body) => {
    const response = await post('/api/auth/refresh', body);

    expect(response.status).toBe(401);
    expect(response.headers.get('content-type')).toContain('text/plain');
    expect(await response.text()).toBe('Invalid refresh token');
  });

  it('with no body at all answers 401 too', async () => {
    const response = await post('/api/auth/refresh');
    expect(response.status).toBe(401);
    expect(await response.text()).toBe('Invalid refresh token');
  });

  it("through the app's authApi: a refresh token gives a new pair", async () => {
    await expect(refreshTokens('mock-refresh-1')).resolves.toEqual({
      token: mockToken(1),
      refreshToken: 'mock-refresh-1',
    });
    await expect(refreshTokens('mock-refresh-1')).resolves.toEqual({
      token: mockToken(2),
      refreshToken: 'mock-refresh-2',
    });
  });

  it("through the app's authApi: an empty refresh token is a RefreshRejectedError 401", async () => {
    const error = await refreshTokens('').catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(RefreshRejectedError);
    expect((error as RefreshRejectedError).status).toBe(401);
    expect((error as RefreshRejectedError).message).toBe('Invalid refresh token');
  });
});

describe('mock access tokens (14.1)', () => {
  it('the login token is a JWT: header alg "none", payload with sub = the mock email, roles ADMIN and exp = iat + 900', async () => {
    const before = Math.floor(Date.now() / 1000);
    const { token } = (await (
      await post('/api/auth/login', mockCredentials)
    ).json()) as AuthResponse;
    const after = Math.floor(Date.now() / 1000);

    const [header, payload, signature] = token.split('.');
    expect(decodeSegment(header)).toEqual({ alg: 'none', typ: 'JWT' });
    const claims = decodeSegment(payload) as {
      sub: string;
      roles: string[];
      iat: number;
      exp: number;
    };
    expect(claims).toEqual({
      sub: 'boss@example.com',
      roles: ['ADMIN'],
      iat: expect.any(Number) as number,
      exp: expect.any(Number) as number,
    });
    expect(claims.iat).toBeGreaterThanOrEqual(before);
    expect(claims.iat).toBeLessThanOrEqual(after);
    expect(claims.exp - claims.iat).toBe(900);
    expect(signature).toBe('mock-signature-1');
  });

  it('the refresh token stays "mock-refresh-<n>" and every access token is different', async () => {
    const first = (await (await post('/api/auth/login', mockCredentials)).json()) as AuthResponse;
    const second = (await (
      await post('/api/auth/refresh', { refreshToken: first.refreshToken })
    ).json()) as AuthResponse;

    expect(first.refreshToken).toBe('mock-refresh-1');
    expect(second.refreshToken).toBe('mock-refresh-2');
    expect(second.token).not.toBe(first.token);
  });

  it('mockAccessToken(n, issuedAt) is deterministic and its segments are base64url without padding', () => {
    const token = mockAccessToken(3, 1_780_000_000);

    expect(token).toBe(mockAccessToken(3, 1_780_000_000));
    expect(token).toMatch(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.mock-signature-3$/);
    expect(decodeSegment(token.split('.')[1])).toEqual({
      sub: 'boss@example.com',
      roles: ['ADMIN'],
      iat: 1_780_000_000,
      exp: 1_780_000_900,
    });
  });
});

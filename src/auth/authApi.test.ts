import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import * as auth from '@/auth';
import { login, LoginRejectedError, refreshTokens, RefreshRejectedError } from './authApi';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('refreshTokens', () => {
  it('posts { refreshToken } to /api/auth/refresh and returns the rotated tokens', async () => {
    const bodies: unknown[] = [];
    server.use(
      http.post('*/api/auth/refresh', async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json({
          token: 'access-2',
          refreshToken: 'refresh-2',
          userId: '7f1c2a4e-0000-4000-8000-000000000001',
        });
      }),
    );

    await expect(refreshTokens('refresh-1')).resolves.toEqual({
      token: 'access-2',
      refreshToken: 'refresh-2',
    });
    expect(bodies).toEqual([{ refreshToken: 'refresh-1' }]);
  });

  it('does not send an Authorization header (own client without interceptors)', async () => {
    localStorage.setItem('auth_token', 'access-1');
    let authorization: string | null = 'not-read';
    server.use(
      http.post('*/api/auth/refresh', ({ request }) => {
        authorization = request.headers.get('authorization');
        return HttpResponse.json({ token: 'a', refreshToken: 'r', userId: 'u' });
      }),
    );

    await refreshTokens('refresh-1');

    expect(authorization).toBeNull();
    localStorage.clear();
  });

  it('a 401 text/plain "Refresh token revoked" becomes RefreshRejectedError with that text', async () => {
    server.use(
      http.post('*/api/auth/refresh', () =>
        HttpResponse.text('Refresh token revoked', { status: 401 }),
      ),
    );

    const error = await refreshTokens('used-refresh').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(RefreshRejectedError);
    expect((error as RefreshRejectedError).status).toBe(401);
    expect((error as RefreshRejectedError).message).toBe('Refresh token revoked');
  });

  it('a 400 "invalid refresh token." is also rejected', async () => {
    server.use(
      http.post('*/api/auth/refresh', () =>
        HttpResponse.text('invalid refresh token.', { status: 400 }),
      ),
    );

    const error = await refreshTokens('bad').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(RefreshRejectedError);
    expect((error as RefreshRejectedError).status).toBe(400);
    expect((error as RefreshRejectedError).message).toBe('invalid refresh token.');
  });

  it('a 5xx is rethrown as is, not as RefreshRejectedError', async () => {
    server.use(
      http.post('*/api/auth/refresh', () => HttpResponse.text('Bad gateway', { status: 502 })),
    );

    const error = await refreshTokens('refresh-1').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(RefreshRejectedError);
  });

  it('a network error is rethrown as is, not as RefreshRejectedError', async () => {
    server.use(http.post('*/api/auth/refresh', () => HttpResponse.error()));

    const error = await refreshTokens('refresh-1').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(RefreshRejectedError);
  });
});

describe('login (9.1)', () => {
  it('posts { email, password } to /api/auth/login and returns token and refreshToken', async () => {
    const bodies: unknown[] = [];
    server.use(
      http.post('*/api/auth/login', async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json({
          token: 'access-1',
          refreshToken: 'refresh-1',
          userId: '7f1c2a4e-0000-4000-8000-000000000001',
        });
      }),
    );

    await expect(login('manager@example.com', 'secret-1')).resolves.toEqual({
      token: 'access-1',
      refreshToken: 'refresh-1',
    });
    expect(bodies).toEqual([{ email: 'manager@example.com', password: 'secret-1' }]);
  });

  it('does not send an Authorization header (own client without interceptors)', async () => {
    localStorage.setItem('auth_token', 'stale-token');
    let authorization: string | null = 'not-read';
    server.use(
      http.post('*/api/auth/login', ({ request }) => {
        authorization = request.headers.get('authorization');
        return HttpResponse.json({ token: 'a', refreshToken: 'r', userId: 'u' });
      }),
    );

    await login('manager@example.com', 'secret-1');

    expect(authorization).toBeNull();
    localStorage.clear();
  });

  it('a 401 "Login error: Bad credentials" becomes LoginRejectedError with that text and status', async () => {
    server.use(
      http.post('*/api/auth/login', () =>
        HttpResponse.text('Login error: Bad credentials', { status: 401 }),
      ),
    );

    const error = await login('manager@example.com', 'wrong').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(LoginRejectedError);
    expect((error as LoginRejectedError).status).toBe(401);
    expect((error as LoginRejectedError).message).toBe('Login error: Bad credentials');
  });

  it.each([400, 403])('a %i is also a LoginRejectedError', async (status) => {
    server.use(http.post('*/api/auth/login', () => HttpResponse.text('Rejected', { status })));

    const error = await login('manager@example.com', 'secret-1').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(LoginRejectedError);
    expect((error as LoginRejectedError).status).toBe(status);
    expect((error as LoginRejectedError).message).toBe('Rejected');
  });

  it('a 401 never triggers a refresh', async () => {
    let refreshCalls = 0;
    server.use(
      http.post('*/api/auth/login', () => HttpResponse.text('Bad credentials', { status: 401 })),
      http.post('*/api/auth/refresh', () => {
        refreshCalls += 1;
        return HttpResponse.json({ token: 'a', refreshToken: 'r', userId: 'u' });
      }),
    );
    localStorage.setItem('refresh_token', 'refresh-1');

    await expect(login('manager@example.com', 'wrong')).rejects.toBeInstanceOf(LoginRejectedError);

    expect(refreshCalls).toBe(0);
    localStorage.clear();
  });

  it('a 5xx is rethrown as is, not as LoginRejectedError', async () => {
    server.use(
      http.post('*/api/auth/login', () => HttpResponse.text('Bad gateway', { status: 502 })),
    );

    const error = await login('manager@example.com', 'secret-1').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(LoginRejectedError);
  });

  it('a network error is rethrown as is, not as LoginRejectedError', async () => {
    server.use(http.post('*/api/auth/login', () => HttpResponse.error()));

    const error = await login('manager@example.com', 'secret-1').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(LoginRejectedError);
  });

  it('a 200 without token throws "Unexpected response from /api/auth/login"', async () => {
    server.use(
      http.post('*/api/auth/login', () => HttpResponse.json({ refreshToken: 'r', userId: 'u' })),
    );

    const error = await login('manager@example.com', 'secret-1').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(LoginRejectedError);
    expect((error as Error).message).toBe('Unexpected response from /api/auth/login');
  });

  it('is exported from @/auth together with LoginRejectedError', () => {
    expect(auth.login).toBe(login);
    expect(auth.LoginRejectedError).toBe(LoginRejectedError);
  });
});

import { http, HttpResponse, type HttpHandler } from 'msw';
import type { AuthResponse } from '@/types';
import { mockAccessToken, mockCredentials } from '../fixtures/auth';

// `*` matches any origin, so the handlers work with VITE_GATEWAY_URL set or empty.
const AUTH = '*/api/auth';

/** Like the gateway (D6): auth errors are `text/plain`. */
function unauthorized(message: string) {
  return HttpResponse.text(message, { status: 401 });
}

async function readBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await request.json();
    return typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/**
 * `POST /api/auth/login` (only `mockCredentials`) and `POST /api/auth/refresh` (any refresh
 * token). Every pair of tokens is new: an unsigned JWT ending in `.mock-signature-<n>` (its `sub`
 * is the mock email) / `mock-refresh-<n>`, counted per handler set.
 */
export function createAuthHandlers(): HttpHandler[] {
  let issued = 0;

  function newTokens(): AuthResponse {
    issued += 1;
    return {
      token: mockAccessToken(issued),
      refreshToken: `mock-refresh-${issued}`,
      userId: '1',
    };
  }

  return [
    http.post(`${AUTH}/login`, async ({ request }) => {
      const { email, password } = await readBody(request);
      if (email !== mockCredentials.email || password !== mockCredentials.password) {
        return unauthorized('Invalid email or password');
      }
      return HttpResponse.json(newTokens());
    }),

    http.post(`${AUTH}/refresh`, async ({ request }) => {
      const { refreshToken } = await readBody(request);
      if (typeof refreshToken !== 'string' || !refreshToken) {
        return unauthorized('Invalid refresh token');
      }
      return HttpResponse.json(newTokens());
    }),
  ];
}

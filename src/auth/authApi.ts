import axios from 'axios';
import { env } from '@/lib/env';
import type { AuthResponse, AuthTokens } from '@/types';

/** The server answered 4xx to the refresh: the session cannot be recovered. */
export class RefreshRejectedError extends Error {
  readonly status: number;

  constructor(message: string, status: number, options?: ErrorOptions) {
    super(message, options);
    this.name = 'RefreshRejectedError';
    this.status = status;
  }
}

/** The server answered 4xx to the login (400/401/403): wrong credentials or a bad request. */
export class LoginRejectedError extends Error {
  readonly status: number;

  constructor(message: string, status: number, options?: ErrorOptions) {
    super(message, options);
    this.name = 'LoginRejectedError';
    this.status = status;
  }
}

// Its own instance without interceptors, so a 401 from /login or /refresh never triggers a refresh.
const authClient = axios.create({ baseURL: env.gatewayUrl, timeout: 60_000 });

/** The 4xx response of an axios error, with its text/plain body as the message; else `null`. */
function clientRejection(error: unknown): { status: number; message: string } | null {
  const response = axios.isAxiosError(error) ? error.response : undefined;
  if (!response || response.status < 400 || response.status >= 500) return null;
  const body: unknown = response.data;
  // Auth errors come back as text/plain, for example "Refresh token revoked".
  const message = typeof body === 'string' && body ? body : (error as Error).message;
  return { status: response.status, message };
}

function toTokens(data: AuthResponse | undefined, path: string): AuthTokens {
  if (typeof data?.token !== 'string' || !data.token) {
    throw new Error(`Unexpected response from ${path}`);
  }
  return { token: data.token, refreshToken: data.refreshToken || undefined };
}

/**
 * `POST /api/auth/login` with `{ email, password }`. Dev only: DevLoginPage is its only caller.
 * A 4xx becomes `LoginRejectedError` (e.g. "Login error: Bad credentials"); a network error, a
 * timeout or a 5xx is rethrown as is.
 */
export async function login(email: string, password: string): Promise<AuthTokens> {
  try {
    const { data } = await authClient.post<AuthResponse>('/api/auth/login', { email, password });
    return toTokens(data, '/api/auth/login');
  } catch (error) {
    const rejection = clientRejection(error);
    if (rejection) {
      throw new LoginRejectedError(rejection.message, rejection.status, { cause: error });
    }
    throw error;
  }
}

/**
 * `POST /api/auth/refresh` with `{ refreshToken }`. The refresh token rotates and is single-use.
 * A 4xx becomes `RefreshRejectedError`; a network error, a timeout or a 5xx is rethrown as is.
 */
export async function refreshTokens(refreshToken: string): Promise<AuthTokens> {
  try {
    const { data } = await authClient.post<AuthResponse>('/api/auth/refresh', { refreshToken });
    return toTokens(data, '/api/auth/refresh');
  } catch (error) {
    const rejection = clientRejection(error);
    if (rejection) {
      throw new RefreshRejectedError(rejection.message, rejection.status, { cause: error });
    }
    throw error;
  }
}

import axios, { type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';
import { endSession, refreshOnce, tokenStore } from '@/auth';
import { env } from '@/lib/env';
import { ApiError } from './ApiError';

// Still exported here: callers (and tests) that import `./http` directly keep working.
export { ApiError };

// Symbol keys survive Axios' config merge, so they reach the interceptors on the retry too.
const sentTokenKey: unique symbol = Symbol('coc.sentToken');
const retriedKey: unique symbol = Symbol('coc.retried');

declare module 'axios' {
  // Type parameters must match Axios' declaration for the interfaces to merge.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars
  interface AxiosRequestConfig<D = any, P = any> {
    /** Access token this request was sent with (`null` = none). */
    [sentTokenKey]?: string | null;
    /** Set on the single retry after a 401. */
    [retriedKey]?: boolean;
  }
}

const TIMEOUT_MS = 60_000; // Render cold starts can take close to a minute.

function hasMessage(value: unknown): value is { message: string } {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { message?: unknown }).message === 'string' &&
    (value as { message: string }).message !== ''
  );
}

/** text/plain body first, then the `message` of a JSON `ApiErrorBody`, then Axios' message. */
function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (axios.isAxiosError(error)) {
    const data: unknown = error.response?.data;
    const message =
      typeof data === 'string' && data ? data : hasMessage(data) ? data.message : error.message;
    return new ApiError(message, { status: error.response?.status ?? null, data, cause: error });
  }
  const message = error instanceof Error ? error.message : String(error);
  return new ApiError(message, { status: null, data: undefined, cause: error });
}

/** Duck-typed: a Blob from another realm (jsdom in tests) fails `instanceof Blob`. */
function isBlobLike(value: unknown): value is Blob {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as Blob).text === 'function' &&
    typeof (value as Blob).size === 'number'
  );
}

/**
 * With `responseType: 'blob'` (D16) the error body arrives as a Blob too. It is replaced with its
 * JSON (the `ApiErrorBody`) or its text, so `toApiError` keeps the server's `message`.
 */
async function decodeBlobErrorBody(error: unknown): Promise<void> {
  if (!axios.isAxiosError(error) || !error.response || !isBlobLike(error.response.data)) return;
  let text: string;
  try {
    text = await error.response.data.text();
  } catch {
    return;
  }
  try {
    error.response.data = JSON.parse(text) as unknown;
  } catch {
    error.response.data = text;
  }
}

function setBearer(config: InternalAxiosRequestConfig, token: string | null): void {
  if (token) config.headers.set('Authorization', `Bearer ${token}`);
  config[sentTokenKey] = token;
}

export function createApiClient(baseURL: string): AxiosInstance {
  const client = axios.create({ baseURL, timeout: TIMEOUT_MS });

  client.interceptors.request.use((config) => {
    // Read on every request so a login in another tab is used right away. The retry keeps the
    // token that refreshOnce returned.
    setBearer(
      config,
      config[retriedKey] ? (config[sentTokenKey] ?? null) : tokenStore.getAccessToken(),
    );
    return config;
  });

  client.interceptors.response.use(undefined, async (error: unknown) => {
    await decodeBlobErrorBody(error);
    if (!axios.isAxiosError(error) || error.response?.status !== 401 || !error.config) {
      throw toApiError(error);
    }
    const config = error.config;
    if (config[retriedKey]) {
      endSession('unauthorized');
      throw toApiError(error);
    }

    let token: string;
    try {
      token = await refreshOnce(config[sentTokenKey] ?? null);
    } catch (refreshError) {
      throw toApiError(refreshError);
    }

    config[retriedKey] = true;
    setBearer(config, token);
    return client.request(config);
  });

  return client;
}

/** Gateway routes, for example `/api/v1/job`. */
export const gateway = createApiClient(env.gatewayUrl);

/** job-management v2 routes, for example `/change-order/20`. */
export const jobManagement = createApiClient(`${env.jobManagementUrl}/api/v2/job-management`);

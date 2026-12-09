import { describe, expect, it } from 'vitest';
import { ApiError } from '@/api';
import { createQueryClient } from '@/app/queryClient';
import { SessionEndedError } from '@/auth';
import { isRetryable } from './retry';

function apiError(status: number | null, cause: unknown = undefined): ApiError {
  return new ApiError(`status ${status}`, { status, data: undefined, cause });
}

describe('isRetryable (4.1, D3)', () => {
  it.each([400, 401, 404, 409])('an ApiError %i is not retried', (status) => {
    expect(isRetryable(apiError(status))).toBe(false);
  });

  it.each([500, 502, 503])('an ApiError %i is retried', (status) => {
    expect(isRetryable(apiError(status))).toBe(true);
  });

  it('a network error (ApiError with status null) is retried', () => {
    expect(isRetryable(apiError(null, new TypeError('Failed to fetch')))).toBe(true);
  });

  it('a plain Error is retried', () => {
    expect(isRetryable(new Error('boom'))).toBe(true);
  });

  it('an ApiError whose cause is a SessionEndedError is not retried', () => {
    expect(isRetryable(apiError(null, new SessionEndedError('refresh-failed')))).toBe(false);
  });

  it('a SessionEndedError itself is not retried', () => {
    expect(isRetryable(new SessionEndedError('no-refresh-token'))).toBe(false);
  });
});

describe('createQueryClient retry policy', () => {
  const retry = createQueryClient().getDefaultOptions().queries?.retry as (
    failureCount: number,
    error: unknown,
  ) => boolean;

  it('retries a retryable error once', () => {
    expect(retry(0, apiError(500))).toBe(true);
    expect(retry(1, apiError(500))).toBe(false);
  });

  it('does not retry a 404 (the detail shows "not found" right away)', () => {
    expect(retry(0, apiError(404))).toBe(false);
  });

  it('does not retry when the session ended', () => {
    expect(retry(0, apiError(null, new SessionEndedError('refresh-failed')))).toBe(false);
  });
});

// Direct imports (not the barrels): this runs at startup and the barrels bring in Axios.
import { ApiError } from '@/api/ApiError';
import { SessionEndedError } from '@/auth/errors';

/**
 * Whether a failed query is worth one more attempt. A 4xx (404, 409, 400, or a 401 the session
 * layer already handled) or an ended session will fail the same way again; network errors and
 * 5xx (for example a Render cold start) may not.
 */
export function isRetryable(error: unknown): boolean {
  if (error instanceof SessionEndedError) return false;
  if (error instanceof Error && error.cause instanceof SessionEndedError) return false;
  if (
    error instanceof ApiError &&
    error.status !== null &&
    error.status >= 400 &&
    error.status < 500
  ) {
    return false;
  }
  return true;
}

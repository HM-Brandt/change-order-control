import { refreshTokens, RefreshRejectedError } from './authApi';
import { SessionEndedError } from './errors';
import { endSession } from './session';
import { tokenStore } from './tokenStore';

const LOCK_NAME = 'coc-auth-refresh';

let inFlight: Promise<string> | null = null;

/** Returns a token different from `failedToken` if another tab or app already stored one. */
function newerToken(failedToken: string | null): string | null {
  const current = tokenStore.getAccessToken();
  return current && current !== failedToken ? current : null;
}

async function work(failedToken: string | null): Promise<string> {
  const alreadyRefreshed = newerToken(failedToken);
  if (alreadyRefreshed) return alreadyRefreshed;

  const refreshToken = tokenStore.getRefreshToken();
  if (!refreshToken) {
    endSession('no-refresh-token');
    throw new SessionEndedError('no-refresh-token');
  }

  try {
    const tokens = await refreshTokens(refreshToken);
    tokenStore.setTokens(tokens);
    return tokens.token;
  } catch (error) {
    if (!(error instanceof RefreshRejectedError)) throw error;
    // The refresh token is single-use: another app may have rotated it while this call was in flight.
    const rotatedElsewhere = newerToken(failedToken);
    if (rotatedElsewhere) return rotatedElsewhere;
    endSession('refresh-failed');
    throw new SessionEndedError('refresh-failed', { cause: error });
  }
}

function runExclusive(task: () => Promise<string>): Promise<string> {
  // Not available in every browser (nor in jsdom); the in-tab single flight still applies.
  const locks =
    typeof navigator === 'undefined' ? undefined : (navigator.locks as LockManager | undefined);
  return locks ? locks.request(LOCK_NAME, task) : task();
}

/**
 * Single-flight refresh: concurrent callers share one promise, and the work runs under a
 * cross-tab lock when `navigator.locks` exists. Resolves the access token to retry with.
 */
export function refreshOnce(failedToken: string | null): Promise<string> {
  inFlight ??= runExclusive(() => work(failedToken)).finally(() => {
    inFlight = null;
  });
  return inFlight;
}

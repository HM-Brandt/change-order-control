import type { AuthTokens } from '@/types';

// Same keys the shared login app and the other apps of this origin write.
export const AUTH_TOKEN_KEY = 'auth_token';
export const REFRESH_TOKEN_KEY = 'refresh_token';

/** `local` = this tab; `remote` = another tab or another app of the same origin. */
export type TokenEvent =
  | { type: 'changed'; token: string; source: 'local' | 'remote' }
  | { type: 'removed'; source: 'local' | 'remote' };

type TokenListener = (event: TokenEvent) => void;

const listeners = new Set<TokenListener>();

function emit(event: TokenEvent): void {
  for (const listener of [...listeners]) listener(event);
}

function handleStorage(event: StorageEvent): void {
  if (event.storageArea !== localStorage) return;
  // `key === null` means another tab called `localStorage.clear()`.
  if (event.key === null) {
    emit({ type: 'removed', source: 'remote' });
    return;
  }
  if (event.key !== AUTH_TOKEN_KEY) return;
  if (event.newValue) {
    emit({ type: 'changed', token: event.newValue, source: 'remote' });
  } else {
    emit({ type: 'removed', source: 'remote' });
  }
}

export const tokenStore = {
  /** Reads `localStorage` on every call, so another tab's login is picked up right away. */
  getAccessToken(): string | null {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  },

  getRefreshToken(): string | null {
    return localStorage.getItem(REFRESH_TOKEN_KEY);
  },

  /** Keeps the current refresh token when the response does not bring a new one. */
  setTokens(tokens: AuthTokens): void {
    localStorage.setItem(AUTH_TOKEN_KEY, tokens.token);
    if (tokens.refreshToken) localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken);
    emit({ type: 'changed', token: tokens.token, source: 'local' });
  },

  clear(): void {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    emit({ type: 'removed', source: 'local' });
  },

  subscribe(listener: TokenListener): () => void {
    if (listeners.size === 0) window.addEventListener('storage', handleStorage);
    listeners.add(listener);
    return () => {
      if (!listeners.delete(listener)) return;
      if (listeners.size === 0) window.removeEventListener('storage', handleStorage);
    };
  },
};

import { tokenStore } from './tokenStore';

export type SessionEndReason =
  'refresh-failed' | 'no-refresh-token' | 'unauthorized' | 'signed-out-elsewhere' | 'signed-out';

export const SESSION_ENDING_EVENT = 'session-ending';

// A module-level target keeps this event apart from anything dispatched on `window`.
const sessionEvents = new EventTarget();

let lastEndReason: SessionEndReason | null = null;

/**
 * Ends the session: emits `session-ending` synchronously (so listeners can save drafts, D11),
 * records the reason and removes both tokens. Does nothing if the session already ended and no
 * token has appeared since.
 */
export function endSession(reason: SessionEndReason): void {
  if (lastEndReason !== null && !tokenStore.getAccessToken()) return;
  sessionEvents.dispatchEvent(new CustomEvent(SESSION_ENDING_EVENT, { detail: reason }));
  lastEndReason = reason;
  tokenStore.clear();
}

/** The user chose "Sign out". Local only: no gateway logout endpoint is known (D6). */
export function signOut(): void {
  endSession('signed-out');
}

export function onSessionEnding(listener: (reason: SessionEndReason) => void): () => void {
  const handler = (event: Event) => {
    listener((event as CustomEvent<SessionEndReason>).detail);
  };
  sessionEvents.addEventListener(SESSION_ENDING_EVENT, handler);
  return () => sessionEvents.removeEventListener(SESSION_ENDING_EVENT, handler);
}

/** Why the last session ended; `null` once a new token arrives. */
export function getLastEndReason(): SessionEndReason | null {
  return lastEndReason;
}

/** Follows the token changes of other tabs and apps. Returns the function that stops it. */
export function startSessionSync(): () => void {
  return tokenStore.subscribe((event) => {
    if (event.type === 'changed') {
      lastEndReason = null;
    } else if (event.source === 'remote') {
      endSession('signed-out-elsewhere');
    }
  });
}

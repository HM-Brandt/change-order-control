import { useSyncExternalStore } from 'react';
import { getLastEndReason, type SessionEndReason } from './session';
import { readTokenSubject } from './tokenClaims';
import { tokenStore } from './tokenStore';

export type SessionStatus = 'authenticated' | 'unauthenticated';

export interface SessionState {
  status: SessionStatus;
  endReason: SessionEndReason | null;
}

function subscribe(onStoreChange: () => void): () => void {
  return tokenStore.subscribe(onStoreChange);
}

function getStatus(): SessionStatus {
  return tokenStore.getAccessToken() ? 'authenticated' : 'unauthenticated';
}

export function useSession(): SessionState {
  const status = useSyncExternalStore(subscribe, getStatus);
  // endSession records the reason before clearing the tokens, so it is ready for this render.
  return { status, endReason: status === 'authenticated' ? null : getLastEndReason() };
}

function getCurrentUser(): string | null {
  return readTokenSubject(tokenStore.getAccessToken());
}

/** The `sub` claim of the current access token (only for display), or `null`. */
export function useCurrentUser(): string | null {
  // A string snapshot is compared by value, so it only re-renders when the subject changes.
  return useSyncExternalStore(subscribe, getCurrentUser);
}

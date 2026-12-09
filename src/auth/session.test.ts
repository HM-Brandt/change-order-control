import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// `lastEndReason` and the listeners live in module state: every test gets fresh modules.
async function loadSession() {
  vi.resetModules();
  const session = await import('./session');
  const { tokenStore } = await import('./tokenStore');
  return { ...session, tokenStore };
}

const cleanups: Array<() => void> = [];

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  while (cleanups.length) cleanups.pop()?.();
  localStorage.clear();
});

function signIn() {
  localStorage.setItem('auth_token', 'access-1');
  localStorage.setItem('refresh_token', 'refresh-1');
}

describe('endSession', () => {
  it('emits session-ending synchronously, before the tokens are removed (D11)', async () => {
    const { endSession, onSessionEnding } = await loadSession();
    signIn();
    const seen: Array<{ reason: string; token: string | null; refresh: string | null }> = [];
    cleanups.push(
      onSessionEnding((reason) => {
        seen.push({
          reason,
          token: localStorage.getItem('auth_token'),
          refresh: localStorage.getItem('refresh_token'),
        });
      }),
    );

    endSession('refresh-failed');

    // Synchronous: already recorded right after the call returns.
    expect(seen).toEqual([{ reason: 'refresh-failed', token: 'access-1', refresh: 'refresh-1' }]);
    expect(localStorage.getItem('auth_token')).toBeNull();
    expect(localStorage.getItem('refresh_token')).toBeNull();
  });

  it('records the reason for getLastEndReason', async () => {
    const { endSession, getLastEndReason } = await loadSession();
    signIn();
    expect(getLastEndReason()).toBeNull();

    endSession('no-refresh-token');

    expect(getLastEndReason()).toBe('no-refresh-token');
  });

  it('is idempotent while there is no token', async () => {
    const { endSession, onSessionEnding, getLastEndReason } = await loadSession();
    signIn();
    const listener = vi.fn();
    cleanups.push(onSessionEnding(listener));

    endSession('refresh-failed');
    endSession('unauthorized');
    endSession('refresh-failed');

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith('refresh-failed');
    expect(getLastEndReason()).toBe('refresh-failed');
  });

  it('ends again once a new token has appeared', async () => {
    const { endSession, onSessionEnding } = await loadSession();
    signIn();
    const listener = vi.fn();
    cleanups.push(onSessionEnding(listener));

    endSession('refresh-failed');
    signIn();
    endSession('unauthorized');

    expect(listener.mock.calls).toEqual([['refresh-failed'], ['unauthorized']]);
  });

  it('does not dispatch session-ending on window', async () => {
    const { endSession } = await loadSession();
    signIn();
    const onWindow = vi.fn();
    window.addEventListener('session-ending', onWindow);
    cleanups.push(() => window.removeEventListener('session-ending', onWindow));

    endSession('refresh-failed');

    expect(onWindow).not.toHaveBeenCalled();
  });

  it('onSessionEnding returns a function that stops the listener', async () => {
    const { endSession, onSessionEnding } = await loadSession();
    signIn();
    const listener = vi.fn();
    const stop = onSessionEnding(listener);
    stop();

    endSession('refresh-failed');

    expect(listener).not.toHaveBeenCalled();
  });
});

describe('signOut (14.1)', () => {
  it('emits session-ending with "signed-out" while the tokens are still there, then removes both', async () => {
    const { signOut, onSessionEnding, getLastEndReason } = await loadSession();
    signIn();
    const seen: Array<{ reason: string; token: string | null; refresh: string | null }> = [];
    cleanups.push(
      onSessionEnding((reason) => {
        seen.push({
          reason,
          token: localStorage.getItem('auth_token'),
          refresh: localStorage.getItem('refresh_token'),
        });
      }),
    );

    signOut();

    expect(seen).toEqual([{ reason: 'signed-out', token: 'access-1', refresh: 'refresh-1' }]);
    expect(localStorage.getItem('auth_token')).toBeNull();
    expect(localStorage.getItem('refresh_token')).toBeNull();
    expect(getLastEndReason()).toBe('signed-out');
  });

  it('notifies the session subscribers that the tokens were removed', async () => {
    const { signOut, tokenStore } = await loadSession();
    signIn();
    const events = vi.fn();
    cleanups.push(tokenStore.subscribe(events));

    signOut();

    expect(events).toHaveBeenCalledWith({ type: 'removed', source: 'local' });
    expect(tokenStore.getAccessToken()).toBeNull();
  });

  it('a second signOut without a new token does nothing', async () => {
    const { signOut, onSessionEnding } = await loadSession();
    signIn();
    const listener = vi.fn();
    cleanups.push(onSessionEnding(listener));

    signOut();
    signOut();

    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('startSessionSync', () => {
  it('ends the session as signed-out-elsewhere when another tab removes auth_token', async () => {
    const { startSessionSync, onSessionEnding, getLastEndReason } = await loadSession();
    signIn();
    const listener = vi.fn();
    cleanups.push(onSessionEnding(listener));
    cleanups.push(startSessionSync());

    localStorage.removeItem('auth_token');
    window.dispatchEvent(
      new StorageEvent('storage', {
        storageArea: localStorage,
        key: 'auth_token',
        oldValue: 'access-1',
        newValue: null,
      }),
    );

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith('signed-out-elsewhere');
    expect(getLastEndReason()).toBe('signed-out-elsewhere');
    // The refresh token left behind is removed too.
    expect(localStorage.getItem('refresh_token')).toBeNull();
  });

  it('a local removal does not end the session a second time', async () => {
    const { startSessionSync, onSessionEnding, endSession } = await loadSession();
    signIn();
    const listener = vi.fn();
    cleanups.push(onSessionEnding(listener));
    cleanups.push(startSessionSync());

    endSession('refresh-failed');

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith('refresh-failed');
  });

  it('clears the last end reason when a new token arrives', async () => {
    const { startSessionSync, endSession, getLastEndReason, tokenStore } = await loadSession();
    signIn();
    cleanups.push(startSessionSync());
    endSession('refresh-failed');
    expect(getLastEndReason()).toBe('refresh-failed');

    tokenStore.setTokens({ token: 'access-2', refreshToken: 'refresh-2' });
    expect(getLastEndReason()).toBeNull();

    endSession('unauthorized');
    localStorage.setItem('auth_token', 'access-3');
    window.dispatchEvent(
      new StorageEvent('storage', {
        storageArea: localStorage,
        key: 'auth_token',
        newValue: 'access-3',
      }),
    );
    expect(getLastEndReason()).toBeNull();
  });

  it('stops reacting after its cleanup runs', async () => {
    const { startSessionSync, onSessionEnding } = await loadSession();
    signIn();
    const listener = vi.fn();
    cleanups.push(onSessionEnding(listener));
    const stop = startSessionSync();
    stop();

    window.dispatchEvent(
      new StorageEvent('storage', { storageArea: localStorage, key: 'auth_token', newValue: null }),
    );

    expect(listener).not.toHaveBeenCalled();
    expect(localStorage.getItem('refresh_token')).toBe('refresh-1');
  });
});

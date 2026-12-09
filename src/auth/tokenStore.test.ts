import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_TOKEN_KEY, REFRESH_TOKEN_KEY, tokenStore, type TokenEvent } from './tokenStore';

/** Simulates the `storage` event the browser fires when another tab changes the storage. */
function storageEventFromOtherTab(init: StorageEventInit) {
  window.dispatchEvent(new StorageEvent('storage', { storageArea: localStorage, ...init }));
}

let unsubscribers: Array<() => void> = [];

function listen() {
  const listener = vi.fn<(event: TokenEvent) => void>();
  unsubscribers.push(tokenStore.subscribe(listener));
  return listener;
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  for (const unsubscribe of unsubscribers) unsubscribe();
  unsubscribers = [];
  localStorage.clear();
  sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('tokenStore', () => {
  it('uses the auth_token and refresh_token keys shared with the other apps', () => {
    expect(AUTH_TOKEN_KEY).toBe('auth_token');
    expect(REFRESH_TOKEN_KEY).toBe('refresh_token');
  });

  it('reads the tokens from localStorage on every call (no cache)', () => {
    expect(tokenStore.getAccessToken()).toBeNull();
    expect(tokenStore.getRefreshToken()).toBeNull();

    localStorage.setItem('auth_token', 'access-1');
    localStorage.setItem('refresh_token', 'refresh-1');
    expect(tokenStore.getAccessToken()).toBe('access-1');
    expect(tokenStore.getRefreshToken()).toBe('refresh-1');

    localStorage.setItem('auth_token', 'access-2');
    expect(tokenStore.getAccessToken()).toBe('access-2');
  });

  it('setTokens writes both tokens and emits a local change', () => {
    const listener = listen();
    tokenStore.setTokens({ token: 'access-1', refreshToken: 'refresh-1' });

    expect(localStorage.getItem('auth_token')).toBe('access-1');
    expect(localStorage.getItem('refresh_token')).toBe('refresh-1');
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith({ type: 'changed', token: 'access-1', source: 'local' });
  });

  it('setTokens without refreshToken keeps the existing refresh token', () => {
    localStorage.setItem('refresh_token', 'refresh-old');
    tokenStore.setTokens({ token: 'access-new' });

    expect(localStorage.getItem('auth_token')).toBe('access-new');
    expect(localStorage.getItem('refresh_token')).toBe('refresh-old');
  });

  it('clear removes both tokens and emits a local removal', () => {
    localStorage.setItem('auth_token', 'access-1');
    localStorage.setItem('refresh_token', 'refresh-1');
    localStorage.setItem('other_app_key', 'kept');
    const listener = listen();

    tokenStore.clear();

    expect(localStorage.getItem('auth_token')).toBeNull();
    expect(localStorage.getItem('refresh_token')).toBeNull();
    expect(localStorage.getItem('other_app_key')).toBe('kept');
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith({ type: 'removed', source: 'local' });
  });

  describe('storage events from another tab', () => {
    it('a new auth_token emits a remote change with the new token', () => {
      const listener = listen();
      localStorage.setItem('auth_token', 'access-from-other-tab');
      storageEventFromOtherTab({
        key: 'auth_token',
        oldValue: 'access-old',
        newValue: 'access-from-other-tab',
      });

      expect(listener).toHaveBeenCalledTimes(1);
      expect(listener).toHaveBeenCalledWith({
        type: 'changed',
        token: 'access-from-other-tab',
        source: 'remote',
      });
    });

    it('auth_token removed (newValue null) emits a remote removal', () => {
      const listener = listen();
      storageEventFromOtherTab({ key: 'auth_token', oldValue: 'access-old', newValue: null });

      expect(listener).toHaveBeenCalledTimes(1);
      expect(listener).toHaveBeenCalledWith({ type: 'removed', source: 'remote' });
    });

    it('localStorage.clear() in another tab (key null) emits a remote removal', () => {
      const listener = listen();
      storageEventFromOtherTab({ key: null, oldValue: null, newValue: null });

      expect(listener).toHaveBeenCalledTimes(1);
      expect(listener).toHaveBeenCalledWith({ type: 'removed', source: 'remote' });
    });

    it('ignores sessionStorage events, even for auth_token', () => {
      const listener = listen();
      window.dispatchEvent(
        new StorageEvent('storage', {
          storageArea: sessionStorage,
          key: 'auth_token',
          newValue: null,
        }),
      );
      window.dispatchEvent(new StorageEvent('storage', { storageArea: sessionStorage, key: null }));

      expect(listener).not.toHaveBeenCalled();
    });

    it('ignores changes to other keys, including refresh_token', () => {
      const listener = listen();
      storageEventFromOtherTab({ key: 'refresh_token', oldValue: 'r1', newValue: 'r2' });
      storageEventFromOtherTab({ key: 'refresh_token', oldValue: 'r1', newValue: null });
      storageEventFromOtherTab({ key: 'some_other_key', oldValue: null, newValue: 'x' });

      expect(listener).not.toHaveBeenCalled();
    });

    it('stops notifying a listener after it unsubscribes', () => {
      const listener = vi.fn();
      const unsubscribe = tokenStore.subscribe(listener);
      unsubscribe();
      storageEventFromOtherTab({ key: 'auth_token', newValue: null });
      tokenStore.setTokens({ token: 'access-1' });

      expect(listener).not.toHaveBeenCalled();
    });

    it('notifies every subscriber once per event', () => {
      const first = listen();
      const second = listen();
      storageEventFromOtherTab({ key: 'auth_token', newValue: 'access-2' });

      expect(first).toHaveBeenCalledTimes(1);
      expect(second).toHaveBeenCalledTimes(1);
    });
  });

  it('adds the window storage listener once and removes it when the last subscriber leaves', () => {
    const add = vi.spyOn(window, 'addEventListener');
    const remove = vi.spyOn(window, 'removeEventListener');
    const storageAdds = () => add.mock.calls.filter(([type]) => type === 'storage').length;
    const storageRemoves = () => remove.mock.calls.filter(([type]) => type === 'storage').length;

    const unsubscribeA = tokenStore.subscribe(() => {});
    const unsubscribeB = tokenStore.subscribe(() => {});
    expect(storageAdds()).toBe(1);

    unsubscribeA();
    expect(storageRemoves()).toBe(0);
    unsubscribeA(); // calling it twice does not remove the shared listener
    expect(storageRemoves()).toBe(0);

    unsubscribeB();
    expect(storageRemoves()).toBe(1);
  });
});

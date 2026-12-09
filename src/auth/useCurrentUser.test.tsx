import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mockAccessToken } from '@/mocks/fixtures/auth';
import { signOut } from './session';
import { tokenStore } from './tokenStore';
import { useCurrentUser } from './useSession';

// 14.1: the user shown in the header is the `sub` of the current access token, and it follows the
// token store (refresh, login or logout in another tab, sign out).

/** base64url of a JSON value, without padding. */
function segment(value: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('');
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const tokenFor = (sub: string) => `${segment({ alg: 'none' })}.${segment({ sub })}.sig`;

beforeEach(() => localStorage.clear());
afterEach(() => localStorage.clear());

describe('useCurrentUser (14.1)', () => {
  it('with the mock token gives boss@example.com', () => {
    localStorage.setItem('auth_token', mockAccessToken(1));
    const { result } = renderHook(() => useCurrentUser());
    expect(result.current).toBe('boss@example.com');
  });

  it('without a session is null', () => {
    const { result } = renderHook(() => useCurrentUser());
    expect(result.current).toBeNull();
  });

  it('a token that is not a JWT gives null (spec "Token sin sub legible")', () => {
    localStorage.setItem('auth_token', 'test-token');
    const { result } = renderHook(() => useCurrentUser());
    expect(result.current).toBeNull();
  });

  it('follows a new token of this tab (refresh or login)', () => {
    localStorage.setItem('auth_token', tokenFor('first@example.com'));
    const { result } = renderHook(() => useCurrentUser());
    expect(result.current).toBe('first@example.com');

    act(() => tokenStore.setTokens({ token: tokenFor('second@example.com') }));
    expect(result.current).toBe('second@example.com');
  });

  it('follows a token written by another tab', () => {
    localStorage.setItem('auth_token', tokenFor('first@example.com'));
    const { result } = renderHook(() => useCurrentUser());

    act(() => {
      const next = tokenFor('other-tab@example.com');
      localStorage.setItem('auth_token', next);
      window.dispatchEvent(
        new StorageEvent('storage', {
          storageArea: localStorage,
          key: 'auth_token',
          newValue: next,
        }),
      );
    });

    expect(result.current).toBe('other-tab@example.com');
  });

  it('is null after signOut', () => {
    localStorage.setItem('auth_token', mockAccessToken(1));
    localStorage.setItem('refresh_token', 'mock-refresh-1');
    const { result } = renderHook(() => useCurrentUser());

    act(() => signOut());

    expect(result.current).toBeNull();
  });
});

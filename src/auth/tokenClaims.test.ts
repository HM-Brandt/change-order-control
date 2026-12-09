import { describe, expect, it } from 'vitest';
import { mockAccessToken } from '@/mocks/fixtures/auth';
import { readTokenSubject } from './tokenClaims';

// 14.1 (D6, spec session-auth "Cerrar sesión y usuario actual"): the `sub` claim of the access
// token, only for display. The signature is never checked.

/** base64url of a UTF-8 string, without padding (as JWTs encode their segments). */
function base64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('');
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** An unsigned JWT whose payload is `payload` serialized as JSON. */
function jwt(payload: unknown): string {
  return `${base64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))}.${base64Url(
    JSON.stringify(payload),
  )}.signature`;
}

describe('readTokenSubject (14.1)', () => {
  it('a valid JWT gives its sub', () => {
    const token = jwt({ sub: 'boss@example.com', roles: ['ADMIN'], iat: 1, exp: 901 });
    expect(readTokenSubject(token)).toBe('boss@example.com');
  });

  it('the token the mock login issues gives the mock email', () => {
    expect(readTokenSubject(mockAccessToken(1))).toBe('boss@example.com');
  });

  it('trims the spaces around sub', () => {
    expect(readTokenSubject(jwt({ sub: '   boss@example.com \n' }))).toBe('boss@example.com');
  });

  it('a sub with only spaces is null', () => {
    expect(readTokenSubject(jwt({ sub: '   ' }))).toBeNull();
  });

  it('without sub is null', () => {
    expect(readTokenSubject(jwt({ roles: ['ADMIN'], iat: 1, exp: 901 }))).toBeNull();
  });

  it.each([
    ['a number', 42],
    ['null', null],
    ['an empty string', ''],
    ['an object', { name: 'boss' }],
  ])('a sub that is %s is null', (_, sub) => {
    expect(readTokenSubject(jwt({ sub }))).toBeNull();
  });

  it('a null token is null', () => {
    expect(readTokenSubject(null)).toBeNull();
  });

  it('an empty token is null', () => {
    expect(readTokenSubject('')).toBeNull();
  });

  it.each([
    ['"abc" (not a JWT)', 'abc'],
    ['two segments', `${base64Url('{"alg":"none"}')}.${base64Url('{"sub":"a@b.com"}')}`],
    ['four segments', `a.${base64Url('{"sub":"a@b.com"}')}.c.d`],
  ])('%s is null', (_, token) => {
    expect(readTokenSubject(token)).toBeNull();
  });

  it('a payload that is not JSON is null', () => {
    expect(readTokenSubject(`header.${base64Url('not json {')}.signature`)).toBeNull();
  });

  it('a payload that is JSON but not an object is null', () => {
    expect(readTokenSubject(`header.${base64Url('"boss@example.com"')}.signature`)).toBeNull();
    expect(readTokenSubject(`header.${base64Url('null')}.signature`)).toBeNull();
  });

  it('a payload that is not valid base64 is null', () => {
    expect(readTokenSubject('header.%%%not-base64%%%.signature')).toBeNull();
  });

  it('decodes UTF-8 characters in sub', () => {
    expect(readTokenSubject(jwt({ sub: 'José Peña Ñúñez 日本' }))).toBe('José Peña Ñúñez 日本');
  });

  it('decodes base64url segments that use "-" and "_" and have no padding', () => {
    // "?>" and "~~~" encode to "/" and "+" in base64, "_" and "-" in base64url.
    const token = jwt({ sub: 'a?>b~~~c' });
    expect(token.split('.')[1]).toMatch(/[-_]/);
    expect(readTokenSubject(token)).toBe('a?>b~~~c');
  });

  it('never throws', () => {
    for (const token of [null, '', '.', '..', 'a.b.c', '...', 'a.=.c', 'a.\u0000.c']) {
      expect(() => readTokenSubject(token)).not.toThrow();
    }
  });
});

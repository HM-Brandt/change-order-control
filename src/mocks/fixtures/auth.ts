/** The only user the mock login accepts (VITE_MOCK_API, e2e tests). Not a real account. */
export const mockCredentials = { email: 'boss@example.com', password: 'e2e-password' } as const;

/** Access tokens last 15 min, like the gateway's (D6). */
const MOCK_TOKEN_LIFETIME_SECONDS = 900;

function base64UrlJson(value: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('');
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * The n-th access token the mock issues: an unsigned JWT
 * `base64url(header).base64url(payload).mock-signature-<n>` whose `sub` is the mock email, so the
 * header shows a user name. `issuedAt` is in seconds; the current time by default.
 */
export function mockAccessToken(n: number, issuedAt = Math.floor(Date.now() / 1000)): string {
  const header = { alg: 'none', typ: 'JWT' };
  const payload = {
    sub: mockCredentials.email,
    roles: ['ADMIN'],
    iat: issuedAt,
    exp: issuedAt + MOCK_TOKEN_LIFETIME_SECONDS,
  };
  return `${base64UrlJson(header)}.${base64UrlJson(payload)}.mock-signature-${n}`;
}

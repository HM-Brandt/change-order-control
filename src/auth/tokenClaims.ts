function decodeBase64Url(segment: string): string {
  const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder('utf-8').decode(bytes);
}

/**
 * The `sub` claim of a JWT access token, trimmed, or `null` when it cannot be read. Only for
 * display: the signature is NOT verified (D6). Never throws.
 */
export function readTokenSubject(token: string | null): string | null {
  if (!token) return null;
  const segments = token.split('.');
  if (segments.length !== 3) return null;
  try {
    const payload: unknown = JSON.parse(decodeBase64Url(segments[1]));
    if (typeof payload !== 'object' || payload === null) return null;
    const { sub } = payload as { sub?: unknown };
    if (typeof sub !== 'string') return null;
    const subject = sub.trim();
    return subject || null;
  } catch {
    return null;
  }
}

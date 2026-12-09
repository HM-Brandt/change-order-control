import { describe, expect, it } from 'vitest';
import { devLoginFormText } from '@/components/organisms/DevLoginForm/text';
import { en } from '@/i18n/en';
import { devLoginText } from '@/pages/DevLoginPage/text';

/** Every string reachable from `en` (functions are called with a sample number). */
function allStrings(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (typeof value === 'function') return [String((value as (n: number) => unknown)(2))];
  if (value && typeof value === 'object') return Object.values(value).flatMap(allStrings);
  return [];
}

// Plan 07, revision 3: the dev-only sign-in copy lives in DevLoginForm/text.ts, never in en.ts,
// so it cannot reach the production bundle through the i18n module.
describe('en.ts keeps dev-only copy out (7.1)', () => {
  it('has no devLogin key', () => {
    expect(en).not.toHaveProperty('devLogin');
  });

  it('contains none of the DevLoginForm texts that are unique to it', () => {
    const strings = allStrings(en);
    for (const text of [
      devLoginFormText.hint,
      devLoginFormText.emailRequired,
      devLoginFormText.passwordRequired,
    ]) {
      expect(strings, text).not.toContain(text);
    }
  });

  // Plan 09: the DevLoginPage error copy lives in DevLoginPage/text.ts, never in en.ts.
  it('contains none of the DevLoginPage texts (9.1)', () => {
    const strings = allStrings(en);
    for (const text of Object.values(devLoginText)) {
      expect(strings, text).not.toContain(text);
      expect(
        strings.some((value) => value.includes(text)),
        text,
      ).toBe(false);
    }
  });

  // Plan 08: the "Mock costs" chip copy lives in app/MockCostsChip.tsx, loaded lazily only in dev.
  it('does not contain the dev-only "Mock costs" chip text (8.1)', () => {
    const strings = allStrings(en);
    expect(strings.some((text) => text.toLowerCase().includes('mock costs'))).toBe(false);
  });
});

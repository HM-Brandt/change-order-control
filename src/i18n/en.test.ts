import { describe, expect, it } from 'vitest';
import { en } from './en';

// Support for 12.1 ("no Spanish text in the interface"): every string the UI copy can produce is
// checked for Spanish-only characters. The copy functions are called with several sample values so
// every branch (singular/plural, with/without a date...) is produced.

/** Spanish accents and punctuation, lower and upper case. */
const SPANISH = /[áéíóúñ¿¡ÁÉÍÓÚÑ]/;

/** Sample argument sets: numbers for counts and ids (1 and 2 for the singular/plural branches), strings for names and dates (empty for the "no value" branches). */
const SAMPLES: unknown[] = [1, 2, 'Sample', ''];

type Entry = { path: string; text: string };

/** Every string reachable from `value`, with its path; functions are called with each sample. */
function allEntries(value: unknown, path: string): Entry[] {
  if (typeof value === 'string') return [{ path, text: value }];
  if (typeof value === 'function') {
    const fn = value as (...args: unknown[]) => unknown;
    return SAMPLES.flatMap((sample) =>
      allEntries(
        fn(...Array.from({ length: Math.max(fn.length, 1) }, () => sample)),
        `${path}(${JSON.stringify(sample)})`,
      ),
    );
  }
  if (Array.isArray(value))
    return value.flatMap((item, index) => allEntries(item, `${path}[${index}]`));
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, item]) => allEntries(item, `${path}.${key}`));
  }
  return [];
}

function spanishEntries(value: unknown): Entry[] {
  return allEntries(value, 'en').filter((entry) => SPANISH.test(entry.text));
}

describe('en.ts has no Spanish text (12.1)', () => {
  it('walks every string, including the ones the copy functions return', () => {
    const entries = allEntries(en, 'en');
    const paths = entries.map((entry) => entry.path);
    expect(paths).toContain('en.app.title');
    expect(paths).toContain('en.common.loading');
    // Functions are called: both branches of a plural come out.
    const pending = entries.filter((entry) => entry.path.startsWith('en.list.pendingCosts('));
    expect(pending.map((entry) => entry.text)).toEqual(
      expect.arrayContaining(['1 pending cost', '2 pending costs']),
    );
  });

  it('flags á é í ó ú ñ ¿ ¡ in any case (the check itself works)', () => {
    for (const text of ['Cotización', 'AÑO', '¿Listo?', '¡Hola!', 'ÉXITO', 'acción', 'menú']) {
      expect(spanishEntries({ text }), text).toHaveLength(1);
    }
    expect(spanishEntries({ text: 'Loading… — Costs saved' })).toEqual([]);
    expect(spanishEntries({ fn: (n: number) => (n === 1 ? 'one' : 'Línea') })).toHaveLength(3);
  });

  it('no string of en.ts contains á é í ó ú ñ ¿ ¡', () => {
    expect(spanishEntries(en)).toEqual([]);
  });
});

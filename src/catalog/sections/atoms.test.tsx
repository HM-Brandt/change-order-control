import { describe, expect, it } from 'vitest';
import * as atoms from '@/components/atoms';
import { renderWithTheme } from '@/test/renderWithTheme';
import { entries } from './atoms';

const ATOM_NAMES = [
  'DateText',
  'MoneyText',
  'CategoryText',
  'StatusChip',
  'MaskedText',
  'TextInput',
  'DecimalInput',
  'SelectInput',
  'IconActionButton',
  'CountBadge',
  'LoadingIndicator',
  // 13.2
  'PendingMark',
  // 14.2
  'BrandLogo',
];

describe('catalog: Atoms section (5.1–5.3, 13.2, 14.2)', () => {
  it('lists exactly the 13 atoms of D15, once each', () => {
    const names = entries.map((entry) => entry.name);

    expect([...names].sort()).toEqual([...ATOM_NAMES].sort());
    expect(new Set(names).size).toBe(names.length);
  });

  it('every listed atom is exported from @/components/atoms', () => {
    for (const name of ATOM_NAMES) {
      expect(atoms).toHaveProperty(name);
    }
  });

  it('every atom has at least one state', () => {
    for (const entry of entries) {
      expect(entry.states.length, entry.name).toBeGreaterThan(0);
    }
  });

  it('PendingMark shows its two uses: "Pending" (list) and "Unsaved changes" (cost bar)', () => {
    const entry = entries.find((item) => item.name === 'PendingMark');
    expect(entry).toBeDefined();
    const texts = (entry?.states ?? []).map(
      (state) => renderWithTheme(<>{state.render()}</>).container.textContent,
    );

    expect(texts).toEqual(['Pending', 'Unsaved changes']);
  });

  it.each(
    entries.flatMap((entry) =>
      entry.states.map((state) => [entry.name, state.label, state.render] as const),
    ),
  )('%s / %s renders without throwing', (_name, _label, render) => {
    expect(() => renderWithTheme(<>{render()}</>)).not.toThrow();
  });
});

import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import * as layouts from '@/components/layouts';
import { mockMatchMedia } from '@/test/mockMatchMedia';
import { renderWithTheme } from '@/test/renderWithTheme';
import { DetailLayoutDemo } from './layoutDemos';
import { entries } from './layouts';

const LAYOUT_NAMES = ['AppLayout', 'ListLayout', 'DetailLayout', 'CenteredLayout'];

let restoreMatchMedia: (() => void) | undefined;

afterEach(() => {
  restoreMatchMedia?.();
  restoreMatchMedia = undefined;
});

describe('catalog: Layouts section (8.1)', () => {
  it('lists exactly the 4 layouts of D15, once each', () => {
    const names = entries.map((entry) => entry.name);

    expect([...names].sort()).toEqual([...LAYOUT_NAMES].sort());
    expect(new Set(names).size).toBe(names.length);
  });

  it('every listed layout is exported from @/components/layouts', () => {
    for (const name of LAYOUT_NAMES) {
      expect(layouts, name).toHaveProperty(name);
    }
  });

  it('every layout has at least one state', () => {
    for (const entry of entries) {
      expect(entry.states.length, entry.name).toBeGreaterThan(0);
    }
  });

  const allStates = entries.flatMap((entry) =>
    entry.states.map((state) => [entry.name, state.label, state.render] as const),
  );

  it.each(allStates)('%s / %s renders without throwing (jsdom default)', (_n, _l, render) => {
    expect(() => renderWithTheme(<>{render()}</>)).not.toThrow();
  });

  it.each(allStates)('%s / %s renders without throwing at 1280 px', (_n, _l, render) => {
    restoreMatchMedia = mockMatchMedia(1280);
    expect(() => renderWithTheme(<>{render()}</>)).not.toThrow();
  });
});

describe('catalog: DetailLayout demos', () => {
  it('with footer shows the CostActionsBar in a sticky footer', () => {
    const { container } = renderWithTheme(<DetailLayoutDemo withFooter />);

    const footer = container.querySelector<HTMLElement>('[data-slot="footer"]');
    expect(footer).not.toBeNull();
    expect(footer).toHaveStyle({ position: 'sticky' });
    expect(screen.getByRole('button', { name: 'Save costs' })).toBeInTheDocument();
  });

  it('without footer has no footer slot and no CostActionsBar', () => {
    const { container } = renderWithTheme(<DetailLayoutDemo withFooter={false} />);

    expect(container.querySelector('[data-slot="footer"]')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Save costs' })).toBeNull();
  });
});

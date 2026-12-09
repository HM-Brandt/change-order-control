import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import * as molecules from '@/components/molecules';
import { renderWithTheme } from '@/test/renderWithTheme';
import { CostLineRowDemo, ConfirmDialogDemo, SearchFieldDemo } from './moleculeDemos';
import { entries } from './molecules';

const MOLECULE_NAMES = [
  'SearchField',
  'IdField',
  'LabeledValue',
  'TotalRow',
  'StateMessage',
  'ActionAlert',
  'ConfirmDialog',
  'JobSummary',
  'ReportSummary',
  'SignatureItem',
  'CostLineRow',
  // 14.2
  'UserMenu',
];

describe('catalog: Molecules section (6.1–6.3, 14.2)', () => {
  it('lists exactly the 12 molecules of D15, once each', () => {
    const names = entries.map((entry) => entry.name);

    expect([...names].sort()).toEqual([...MOLECULE_NAMES].sort());
    expect(new Set(names).size).toBe(names.length);
  });

  it('every listed molecule is exported from @/components/molecules', () => {
    for (const name of MOLECULE_NAMES) {
      expect(molecules).toHaveProperty(name);
    }
  });

  it('every molecule has at least one state', () => {
    for (const entry of entries) {
      expect(entry.states.length, entry.name).toBeGreaterThan(0);
    }
  });

  it.each(
    entries.flatMap((entry) =>
      entry.states.map((state) => [entry.name, state.label, state.render] as const),
    ),
  )('%s / %s renders without throwing', (_name, _label, render) => {
    expect(() => renderWithTheme(<>{render()}</>)).not.toThrow();
  });
});

describe('catalog: interactive molecule demos', () => {
  it('SearchFieldDemo keeps the text and clears it', async () => {
    const user = userEvent.setup();
    renderWithTheme(<SearchFieldDemo label="Search jobs" initialValue="Riverside" />);

    const input = screen.getByRole('searchbox', { name: 'Search jobs' });
    expect(input).toHaveValue('Riverside');

    await user.click(screen.getByRole('button', { name: 'Clear search' }));

    expect(input).toHaveValue('');
  });

  it('ConfirmDialogDemo opens the dialog and Escape closes it as "Cancelled"', async () => {
    const user = userEvent.setup();
    renderWithTheme(
      <ConfirmDialogDemo
        openLabel="Open dialog"
        title="Leave without saving?"
        message="You have unsaved cost changes."
        confirmLabel="Leave without saving"
        cancelLabel="Keep editing"
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Open dialog' }));
    expect(screen.getByRole('dialog', { name: 'Leave without saving?' })).toBeInTheDocument();

    await user.keyboard('{Escape}');

    expect(await screen.findByText('Last choice: Cancelled')).toBeInTheDocument();
  });

  it('CostLineRowDemo recalculates the total live (1×6×117 → $702.00)', async () => {
    const user = userEvent.setup();
    renderWithTheme(<CostLineRowDemo lineLabel="Line 1" />);

    await user.type(screen.getByRole('textbox', { name: 'Quantity' }), '1');
    await user.type(screen.getByRole('textbox', { name: 'Hours' }), '6');
    await user.type(screen.getByRole('textbox', { name: 'Rate' }), '117');

    expect(screen.getByText('$702.00')).toBeInTheDocument();
  });
});

describe('catalog: UserMenu states (14.2)', () => {
  const entry = entries.find((item) => item.name === 'UserMenu');

  it('shows inline, menu, no name (both variants) and a long email', () => {
    expect(entry?.states.map((state) => state.label)).toEqual([
      'Inline (from 900 px)',
      'Menu (below 900 px; click the account icon)',
      'Inline, no name',
      'Menu, no name',
      'Inline, long email (ellipsis; hover for the full name)',
    ]);
  });

  it('the long email state cuts the name with an ellipsis and keeps it in the title', () => {
    const longEmail = entry?.states.find((state) => state.label.startsWith('Inline, long email'));
    expect(longEmail).toBeDefined();
    renderWithTheme(<>{longEmail?.render()}</>);

    const name = screen.getByTitle(/@hmbrandtdemolition\.example\.com$/);
    expect(name).toHaveStyle({ textOverflow: 'ellipsis', whiteSpace: 'nowrap' });
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
  });
});

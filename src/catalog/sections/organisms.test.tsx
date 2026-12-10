import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import * as organisms from '@/components/organisms';
import * as devLoginForm from '@/components/organisms/DevLoginForm';
import { mockMatchMedia } from '@/test/mockMatchMedia';
import { renderWithTheme } from '@/test/renderWithTheme';
import {
  DevLoginFormDemo,
  JobAccordionListDemo,
  ReportListSelectionDemo,
  TaskCostEditorDemo,
} from './organismDemos';
import { savedLines } from './organismData';
import { entries } from './organisms';

const ORGANISM_NAMES = [
  'AppHeader',
  'DevLoginForm',
  'JobAccordionList',
  'ReportList',
  'ChangeOrderHeader',
  'TaskDetailsCard',
  'SignatureList',
  'TaskCostEditor',
  'CostActionsBar',
];

let restoreMatchMedia: (() => void) | undefined;

afterEach(() => {
  restoreMatchMedia?.();
  restoreMatchMedia = undefined;
});

describe('catalog: Organisms section (7.1–7.4)', () => {
  it('lists exactly the 9 organisms of D15, once each', () => {
    const names = entries.map((entry) => entry.name);

    expect([...names].sort()).toEqual([...ORGANISM_NAMES].sort());
    expect(new Set(names).size).toBe(names.length);
  });

  it('every listed organism is exported (DevLoginForm by its own path)', () => {
    for (const name of ORGANISM_NAMES) {
      const source = name === 'DevLoginForm' ? devLoginForm : organisms;
      expect(source, name).toHaveProperty(name);
    }
  });

  it('every organism has at least one state', () => {
    for (const entry of entries) {
      expect(entry.states.length, entry.name).toBeGreaterThan(0);
    }
  });

  const allStates = entries.flatMap((entry) =>
    entry.states.map((state) => [entry.name, state.label, state.render] as const),
  );

  it.each(allStates)(
    '%s / %s renders without throwing (cards, jsdom default)',
    (_n, _l, render) => {
      expect(() => renderWithTheme(<>{render()}</>)).not.toThrow();
    },
  );

  it.each(allStates)('%s / %s renders without throwing at 1280 px', (_n, _l, render) => {
    restoreMatchMedia = mockMatchMedia(1280);
    expect(() => renderWithTheme(<>{render()}</>)).not.toThrow();
  });
});

describe('catalog: interactive organism demos', () => {
  it('DevLoginFormDemo shows the validation when submitted empty', async () => {
    const user = userEvent.setup();
    renderWithTheme(<DevLoginFormDemo />);

    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Enter your email')).toBeInTheDocument();
    expect(screen.getByText('Enter your password')).toBeInTheDocument();
  });

  it('JobAccordionListDemo expands one job at a time', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    const user = userEvent.setup();
    renderWithTheme(<JobAccordionListDemo />);

    expect(screen.queryAllByRole('button', { expanded: true })).toEqual([]);

    await user.click(screen.getByText('Riverside Plaza Renovation'));
    expect(screen.getAllByRole('button', { expanded: true })).toHaveLength(1);

    await user.click(screen.getByText('Cedar Park Fire Station 4'));
    const expanded = screen.getAllByRole('button', { expanded: true });
    expect(expanded).toHaveLength(1);
    expect(expanded[0]).toHaveTextContent('Cedar Park Fire Station 4');
    // Job 15 starts in error; Retry loads its reports.
    const alert = await screen.findByRole('alert');
    await user.click(within(alert).getByRole('button', { name: 'Retry' }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getAllByRole('listitem').length).toBeGreaterThan(0);
  });

  it('TaskCostEditorDemo shows the saved lines with subtotal $1,722.00 and enables Save after an edit', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    const user = userEvent.setup();
    renderWithTheme(<TaskCostEditorDemo lines={savedLines} />);

    expect(screen.getByText('Subtotal').parentElement).toHaveTextContent('$1,722.00');
    expect(screen.getByRole('button', { name: 'Save costs' })).toBeDisabled();

    await user.click(
      within(screen.getByRole('group', { name: 'Line 2' })).getByRole('button', {
        name: 'Remove line',
      }),
    );

    expect(screen.getByText('Subtotal').parentElement).toHaveTextContent('$702.00');
    expect(screen.getByRole('button', { name: 'Save costs' })).toBeEnabled();
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
  });
});

describe('catalog: AppHeader states (14.2)', () => {
  const entry = entries.find((item) => item.name === 'AppHeader');

  it('has the states "default", "with user" and "with actions + user"', () => {
    expect(entry?.states.map((state) => state.label)).toEqual([
      'Default (logo only)',
      'With user (inline from 900 px, account menu below)',
      'With actions + user',
    ]);
  });

  it('every state shows the logo; the user states show the user and "Sign out" at 1280 px', () => {
    restoreMatchMedia = mockMatchMedia(1280);
    const [byDefault, withUser, withActionsAndUser] = entry?.states ?? [];

    const first = renderWithTheme(<>{byDefault.render()}</>);
    const banner = screen.getByRole('banner');
    expect(within(banner).getByRole('img', { name: 'HM Brandt Demolition' })).toBeInTheDocument();
    expect(within(banner).queryByRole('button', { name: 'Sign out' })).toBeNull();
    first.unmount();

    for (const state of [withUser, withActionsAndUser]) {
      const { unmount } = renderWithTheme(<>{state.render()}</>);
      const header = screen.getByRole('banner');
      expect(within(header).getByRole('img', { name: 'HM Brandt Demolition' })).toBeInTheDocument();
      expect(within(header).getByText('boss@example.com')).toBeInTheDocument();
      expect(within(header).getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
      unmount();
    }
  });
});

describe('catalog: ReportList selection states (16.4)', () => {
  const entry = entries.find((item) => item.name === 'ReportList');

  it('has the "with selection" and "over the limit" states', () => {
    const labels = entry?.states.map((state) => state.label) ?? [];
    expect(labels).toContain(
      'With selection (2 of 3 selected; click to change, Print selected shows the ids)',
    );
    expect(labels).toContain('With selection over the limit (max 1)');
  });

  it.each([1280, 375])(
    'at %i px "with selection" starts with 2 of 3 selected and "Print selected" shows them in list order',
    async (width) => {
      restoreMatchMedia = mockMatchMedia(width);
      const user = userEvent.setup();
      renderWithTheme(<ReportListSelectionDemo initialIds={[20, 19]} />);

      expect(screen.getByText('2 selected')).toBeInTheDocument();
      const boxes = screen
        .getAllByRole('listitem')
        .map((item) => within(item).getByRole('checkbox'));
      expect(boxes.map((box) => (box as HTMLInputElement).checked)).toEqual([true, true, false]);
      expect(screen.getByRole('checkbox', { name: 'Select all reports' })).toHaveAttribute(
        'data-indeterminate',
        'true',
      );

      await user.click(screen.getByRole('button', { name: 'Print selected' }));

      expect(screen.getByText('Print selected: 20, 19')).toBeInTheDocument();
    },
  );

  it('"over the limit" disables "Print selected" and shows the limit', () => {
    restoreMatchMedia = mockMatchMedia(1280);
    renderWithTheme(<ReportListSelectionDemo initialIds={[20, 19]} maxSelection={1} />);

    expect(screen.getByRole('button', { name: 'Print selected' })).toBeDisabled();
    expect(screen.getByText('Select up to 1 reports to print.')).toBeInTheDocument();
  });
});

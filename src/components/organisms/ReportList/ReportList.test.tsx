import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ReportList, type ReportListItem } from '@/components/organisms';
import { mockMatchMedia } from '@/test/mockMatchMedia';
import { renderWithTheme } from '@/test/renderWithTheme';

// Reports of job 7, given out of order. Two of them (20 and 22) share the date 2026-06-04 and every
// one has orderNumber 0, as is common in the real data, so the tie is broken by id. The cost follows
// the D4 rule as the page resolves it: FINALIZED at 0 → pending, DRAFT at 0 → none (13.2).
const report = (
  id: number,
  orderDate: string,
  status: ReportListItem['status'] = 'FINALIZED',
): ReportListItem => ({
  id,
  orderNumber: 0,
  orderDate,
  managerName: 'Glen Harper',
  status,
  cost: status === 'FINALIZED' ? { state: 'pending' } : { state: 'none' },
  href: `/change-orders/${id}`,
});

const reports: ReportListItem[] = [
  report(13, '2026-05-21', 'DRAFT'),
  { ...report(19, '2026-06-02'), cost: { state: 'costed', amount: 1250 } },
  report(20, '2026-06-04'),
  report(21, '2026-06-06'),
  { ...report(22, '2026-06-04'), managerName: 'Employee #57', managerUnknown: true },
];

let restoreMatchMedia: (() => void) | undefined;

afterEach(() => {
  restoreMatchMedia?.();
  restoreMatchMedia = undefined;
});

/** The ids in screen order, read from each report's "Open" link. */
function renderedOrder(): number[] {
  return screen
    .getAllByRole('listitem')
    .map((item) => within(item).getByRole('link').getAttribute('href'))
    .map((href) => Number(href?.split('/').pop()));
}

describe('ReportList (7.2)', () => {
  it('orders by orderDate descending, and by id descending when the date ties', () => {
    restoreMatchMedia = mockMatchMedia(1280);
    renderWithTheme(<ReportList status="success" reports={reports} />);

    expect(renderedOrder()).toEqual([21, 22, 20, 19, 13]);
  });

  it('keeps the same order in cards (375 px)', () => {
    restoreMatchMedia = mockMatchMedia(375);
    renderWithTheme(<ReportList status="success" reports={reports} />);

    expect(renderedOrder()).toEqual([21, 22, 20, 19, 13]);
  });

  it('does not mutate the reports it receives', () => {
    restoreMatchMedia = mockMatchMedia(1280);
    const input = Object.freeze([...reports]) as ReportListItem[];

    renderWithTheme(<ReportList status="success" reports={input} />);

    expect(input.map((item) => item.id)).toEqual([13, 19, 20, 21, 22]);
  });

  it('every "Open" link has its own name, from manager and date, without the ID (orderNumber is 0)', () => {
    restoreMatchMedia = mockMatchMedia(1280);
    renderWithTheme(<ReportList status="success" reports={reports} />);

    const names = screen
      .getAllByRole('listitem')
      .map((item) => within(item).getByRole('link').getAttribute('aria-label'));
    expect(names).toEqual([
      'Open change order from Glen Harper, 06/06/2026',
      'Open change order from Employee #57, 06/04/2026',
      'Open change order from Glen Harper, 06/04/2026',
      'Open change order from Glen Harper, 06/02/2026',
      'Open change order from Glen Harper, 05/21/2026',
    ]);
    expect(new Set(names).size).toBe(names.length);
    screen.getAllByRole('link').forEach((link) => expect(link).toHaveTextContent(/^Open$/));
  });

  it('shows the date as MM/DD/YYYY and the manager of each report', () => {
    restoreMatchMedia = mockMatchMedia(1280);
    renderWithTheme(<ReportList status="success" reports={[report(20, '2026-06-04')]} />);

    const item = screen.getByRole('listitem');
    expect(within(item).getByText('06/04/2026')).toBeInTheDocument();
    expect(within(item).getByText('Glen Harper')).toBeInTheDocument();
    expect(within(item).getByText('Finalized')).toBeInTheDocument();
  });

  it('at 1280 px shows the column headers and ReportSummary rows', () => {
    restoreMatchMedia = mockMatchMedia(1280);
    const { container } = renderWithTheme(<ReportList status="success" reports={reports} />);

    for (const header of ['Manager', 'Order date', 'Order #', 'Status', 'Cost', 'ID']) {
      expect(screen.getByText(header)).toBeInTheDocument();
    }
    const variants = [...container.querySelectorAll('[data-variant]')].map((node) =>
      node.getAttribute('data-variant'),
    );
    expect(variants).toEqual(['row', 'row', 'row', 'row', 'row']);
  });

  it('at 375 px uses cards without column headers', () => {
    restoreMatchMedia = mockMatchMedia(375);
    const { container } = renderWithTheme(<ReportList status="success" reports={reports} />);

    expect(screen.queryByText('Manager')).toBeNull();
    expect(screen.queryByText('Order date')).toBeNull();
    expect(screen.queryByText('Status')).toBeNull();
    const variants = [...container.querySelectorAll('[data-variant]')].map((node) =>
      node.getAttribute('data-variant'),
    );
    expect(variants).toEqual(['card', 'card', 'card', 'card', 'card']);
  });

  it('loading shows the "Loading reports…" indicator and no list', () => {
    renderWithTheme(<ReportList status="loading" />);

    expect(screen.getByRole('progressbar', { name: 'Loading reports…' })).toBeInTheDocument();
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('error shows the message and Retry calls onRetry', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    renderWithTheme(<ReportList status="error" reports={reports} onRetry={onRetry} />);

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent("Couldn't load this job's reports.");
    expect(alert).toHaveTextContent('Check your connection, then retry.');
    expect(screen.queryByRole('list')).toBeNull();

    await user.click(within(alert).getByRole('button', { name: 'Retry' }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('success without reports shows "This job has no change orders."', () => {
    renderWithTheme(<ReportList status="success" reports={[]} />);

    expect(screen.getByRole('status')).toHaveTextContent('This job has no change orders.');
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('starts with every ID hidden, and showing one ID does not reveal the others', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    const user = userEvent.setup();
    renderWithTheme(<ReportList status="success" reports={reports} />);

    const [first, ...rest] = screen.getAllByRole('listitem');
    expect(within(first).queryByText('21')).toBeNull();

    await user.click(within(first).getByRole('button', { name: 'Show ID' }));

    expect(within(first).getByText('21')).toBeInTheDocument();
    expect(within(first).getByRole('button', { name: 'Hide ID' })).toBeInTheDocument();
    const ids = [22, 20, 19, 13];
    rest.forEach((item, index) => {
      expect(within(item).queryByText(String(ids[index]))).toBeNull();
      expect(within(item).getByText('Hidden')).toBeInTheDocument();
      expect(within(item).getByRole('button', { name: 'Show ID' })).toBeInTheDocument();
    });
  });

  it('copying an ID calls onIdCopied', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    const user = userEvent.setup();
    const onIdCopied = vi.fn();
    renderWithTheme(
      <ReportList status="success" reports={[report(20, '2026-06-04')]} onIdCopied={onIdCopied} />,
    );

    await user.click(screen.getByRole('button', { name: 'Copy ID' }));

    expect(onIdCopied).toHaveBeenCalledTimes(1);
    expect(await navigator.clipboard.readText()).toBe('20');
  });

  it('13.2: the column headers are Manager, Order date, Order #, Status, Cost, ID, in that order', () => {
    restoreMatchMedia = mockMatchMedia(1280);
    renderWithTheme(<ReportList status="success" reports={reports} />);

    const status = screen.getByText('Status');
    const cost = screen.getByText('Cost');
    const id = screen.getByText('ID');
    // Same header row, Cost between Status and ID.
    expect(cost.parentElement).toBe(status.parentElement);
    const headers = [...(status.parentElement?.children ?? [])].map((cell) => cell.textContent);
    expect(headers).toEqual(['Manager', 'Order date', 'Order #', 'Status', 'Cost', 'ID', '']);
    expect(id.parentElement).toBe(status.parentElement);
  });

  it.each([1280, 375])(
    '13.2: at %i px each report shows its cost: "Pending", "$1,250.00" or "—"',
    (width) => {
      restoreMatchMedia = mockMatchMedia(width);
      renderWithTheme(<ReportList status="success" reports={reports} />);

      // Screen order: 21, 22, 20 (FINALIZED at 0), 19 (costed), 13 (DRAFT).
      const items = screen.getAllByRole('listitem');
      const cost = (item: HTMLElement) => ({
        pending: within(item).queryByText('Pending') !== null,
        costed: within(item).queryByText('$1,250.00') !== null,
        none: within(item).queryByText('—') !== null,
      });
      expect(items.map(cost)).toEqual([
        { pending: true, costed: false, none: false },
        { pending: true, costed: false, none: false },
        { pending: true, costed: false, none: false },
        { pending: false, costed: true, none: false },
        { pending: false, costed: false, none: true },
      ]);
    },
  );
});

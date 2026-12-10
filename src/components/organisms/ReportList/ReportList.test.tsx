import { useState } from 'react';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ReportList, type ReportListItem, type ReportListProps } from '@/components/organisms';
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

// --- 16.4: selection and "Print selected" (D16) ------------------------------------------------

/** ReportList with the selection on, holding the selected ids like JobReportsSection does. */
function SelectableList({
  initialIds = [],
  ...props
}: Omit<ReportListProps, 'status' | 'selectedIds' | 'onSelectedIdsChange'> & {
  initialIds?: number[];
}) {
  const [selectedIds, setSelectedIds] = useState<Set<number>>(() => new Set(initialIds));
  return (
    <ReportList
      status="success"
      reports={reports}
      {...props}
      selectedIds={selectedIds}
      onSelectedIdsChange={setSelectedIds}
    />
  );
}

const selectAllBox = () => screen.getByRole('checkbox', { name: 'Select all reports' });
const printSelectedButton = () => screen.getByRole('button', { name: 'Print selected' });
const selectedCount = () => screen.getByRole('status');
/** The row checkboxes (without "Select all"), in screen order. */
const rowBoxes = () =>
  screen.getAllByRole('listitem').map((item) => within(item).getByRole('checkbox'));
const rowBoxOf = (id: number) => {
  const item = screen
    .getAllByRole('listitem')
    .find((li) => within(li).getByRole('link').getAttribute('href') === `/change-orders/${id}`);
  if (!item) throw new Error(`No report ${id}`);
  return within(item).getByRole('checkbox');
};

/** `count` FINALIZED reports with distinct ids and dates. */
const manyReports = (count: number): ReportListItem[] =>
  Array.from({ length: count }, (_, index) =>
    report(
      100 + index,
      `2026-0${1 + Math.floor(index / 28)}-${String((index % 28) + 1).padStart(2, '0')}`,
    ),
  );

describe('ReportList selection (16.4, D16)', () => {
  it.each([1280, 375])(
    'without selection props at %i px it renders as before: no checkboxes, no count and no "Print selected"',
    (width) => {
      restoreMatchMedia = mockMatchMedia(width);
      renderWithTheme(<ReportList status="success" reports={reports} />);

      expect(screen.queryAllByRole('checkbox')).toEqual([]);
      expect(screen.queryByRole('button', { name: 'Print selected' })).toBeNull();
      expect(screen.queryByText(/selected$/)).toBeNull();
      expect(screen.queryByTestId('report-selection-bar')).toBeNull();
      expect(screen.getAllByRole('listitem')).toHaveLength(5);
    },
  );

  it('with only selectedIds (no onSelectedIdsChange) the selection stays off', () => {
    restoreMatchMedia = mockMatchMedia(1280);
    renderWithTheme(<ReportList status="success" reports={reports} selectedIds={new Set([20])} />);

    expect(screen.queryAllByRole('checkbox')).toEqual([]);
    expect(screen.queryByTestId('report-selection-bar')).toBeNull();
  });

  it('at 1280 px "Select all" is the first cell of the header row, and each row has its own named checkbox', () => {
    restoreMatchMedia = mockMatchMedia(1280);
    renderWithTheme(<SelectableList />);

    // Header row: "Select all" first, then the same labels as before.
    const header = screen.getByText('Status').parentElement as HTMLElement;
    expect(header.firstElementChild).toContainElement(selectAllBox());
    expect(within(screen.getByTestId('report-selection-bar')).queryByRole('checkbox')).toBeNull();

    expect(rowBoxes().map((box) => box.getAttribute('aria-label'))).toEqual([
      'Select change order #0 from Glen Harper, 06/06/2026',
      'Select change order #0 from Employee #57, 06/04/2026',
      'Select change order #0 from Glen Harper, 06/04/2026',
      'Select change order #0 from Glen Harper, 06/02/2026',
      'Select change order #0 from Glen Harper, 05/21/2026',
    ]);
    rowBoxes().forEach((box) => expect(box).not.toBeChecked());
    expect(selectedCount()).toHaveTextContent('0 selected');
    expect(printSelectedButton()).toBeDisabled();
  });

  it('spec "Seleccionar todos": "Select all" checks every report and the count says so', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    const user = userEvent.setup();
    renderWithTheme(<SelectableList />);

    await user.click(selectAllBox());

    rowBoxes().forEach((box) => expect(box).toBeChecked());
    expect(selectAllBox()).toBeChecked();
    expect(selectAllBox()).toHaveAttribute('data-indeterminate', 'false');
    expect(selectedCount()).toHaveTextContent('5 selected');
    expect(printSelectedButton()).toBeEnabled();
  });

  it('a partial selection leaves "Select all" indeterminate; clicking it then selects all, and again clears', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    const user = userEvent.setup();
    renderWithTheme(<SelectableList />);

    await user.click(rowBoxOf(20));

    expect(rowBoxOf(20)).toBeChecked();
    expect(selectedCount()).toHaveTextContent('1 selected');
    expect(selectAllBox()).not.toBeChecked();
    expect(selectAllBox()).toHaveAttribute('data-indeterminate', 'true');

    await user.click(selectAllBox());
    expect(selectedCount()).toHaveTextContent('5 selected');
    expect(selectAllBox()).toHaveAttribute('data-indeterminate', 'false');

    await user.click(rowBoxOf(13));
    expect(selectedCount()).toHaveTextContent('4 selected');
    expect(selectAllBox()).toHaveAttribute('data-indeterminate', 'true');

    await user.click(selectAllBox());
    await user.click(selectAllBox());
    rowBoxes().forEach((box) => expect(box).not.toBeChecked());
    expect(selectedCount()).toHaveTextContent('0 selected');
    expect(selectAllBox()).toHaveAttribute('data-indeterminate', 'false');
  });

  it('unchecking a row removes it from the selection', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    const user = userEvent.setup();
    renderWithTheme(<SelectableList initialIds={[20, 21]} />);
    expect(selectedCount()).toHaveTextContent('2 selected');

    await user.click(rowBoxOf(21));

    expect(rowBoxOf(21)).not.toBeChecked();
    expect(rowBoxOf(20)).toBeChecked();
    expect(selectedCount()).toHaveTextContent('1 selected');
  });

  it('onSelectedIdsChange receives a new Set with the toggled id', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    const user = userEvent.setup();
    const onSelectedIdsChange = vi.fn();
    const selected = new Set([20]);
    renderWithTheme(
      <ReportList
        status="success"
        reports={reports}
        selectedIds={selected}
        onSelectedIdsChange={onSelectedIdsChange}
      />,
    );

    await user.click(rowBoxOf(13));

    expect(onSelectedIdsChange).toHaveBeenCalledTimes(1);
    const next = onSelectedIdsChange.mock.calls[0][0] as Set<number>;
    expect(next).not.toBe(selected);
    expect([...next].sort()).toEqual([13, 20]);
    expect([...selected]).toEqual([20]);
  });

  it('ids in selectedIds that are not in the reports are ignored by the count and by "Print selected"', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    const user = userEvent.setup();
    const onPrintSelected = vi.fn();
    renderWithTheme(
      <ReportList
        status="success"
        reports={reports}
        selectedIds={new Set([20, 999])}
        onSelectedIdsChange={vi.fn()}
        onPrintSelected={onPrintSelected}
      />,
    );

    expect(selectedCount()).toHaveTextContent('1 selected');
    await user.click(printSelectedButton());

    expect(onPrintSelected).toHaveBeenCalledWith([20]);
  });

  it('spec "Imprimir dos reportes": onPrintSelected receives the ids in the list order (date descending, then id), not the click order', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    const user = userEvent.setup();
    const onPrintSelected = vi.fn();
    renderWithTheme(<SelectableList onPrintSelected={onPrintSelected} />);

    // Clicked oldest first; 20 and 22 share 06/04/2026.
    await user.click(rowBoxOf(13));
    await user.click(rowBoxOf(20));
    await user.click(rowBoxOf(22));
    await user.click(rowBoxOf(21));
    await user.click(printSelectedButton());

    expect(onPrintSelected).toHaveBeenCalledTimes(1);
    expect(onPrintSelected).toHaveBeenCalledWith([21, 22, 20, 13]);
  });

  it('spec "Sin selección": "Print selected" is disabled with nothing selected', () => {
    restoreMatchMedia = mockMatchMedia(1280);
    renderWithTheme(<SelectableList onPrintSelected={vi.fn()} />);

    expect(printSelectedButton()).toBeDisabled();
    expect(selectedCount()).toHaveTextContent('0 selected');
  });

  it('"Print selected" is disabled while printing', () => {
    restoreMatchMedia = mockMatchMedia(1280);
    renderWithTheme(<SelectableList initialIds={[20]} printing />);

    expect(printSelectedButton()).toBeDisabled();
  });

  it('spec "Más de 50 seleccionados": 51 selected disables "Print selected" and shows "Select up to 50 reports to print."', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    const user = userEvent.setup();
    const many = manyReports(51);
    const onPrintSelected = vi.fn();
    renderWithTheme(
      <SelectableList
        reports={many}
        initialIds={many.map((item) => item.id)}
        maxSelection={50}
        onPrintSelected={onPrintSelected}
      />,
    );

    expect(selectedCount()).toHaveTextContent('51 selected');
    expect(printSelectedButton()).toBeDisabled();
    expect(screen.getByText('Select up to 50 reports to print.')).toBeInTheDocument();

    // Back to 50: enabled again and the notice goes away.
    await user.click(rowBoxOf(100));
    expect(selectedCount()).toHaveTextContent('50 selected');
    expect(printSelectedButton()).toBeEnabled();
    expect(screen.queryByText('Select up to 50 reports to print.')).toBeNull();

    await user.click(printSelectedButton());
    expect(onPrintSelected.mock.calls[0][0]).toHaveLength(50);
    // 51 full rows (each with its IdField) are slow to render in jsdom when every suite runs.
  }, 30_000);

  it('the count says "1 selected" and "N selected"', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    const user = userEvent.setup();
    renderWithTheme(<SelectableList />);

    await user.click(rowBoxOf(21));
    expect(selectedCount()).toHaveTextContent(/^1 selected$/);
    await user.click(rowBoxOf(19));
    expect(selectedCount()).toHaveTextContent(/^2 selected$/);
  });

  it('the card variant (375 px) shows a checkbox per report and "Select all" in the selection bar', async () => {
    restoreMatchMedia = mockMatchMedia(375);
    const user = userEvent.setup();
    const onPrintSelected = vi.fn();
    const { container } = renderWithTheme(<SelectableList onPrintSelected={onPrintSelected} />);

    const variants = [...container.querySelectorAll('[data-variant]')].map((node) =>
      node.getAttribute('data-variant'),
    );
    expect(variants).toEqual(['card', 'card', 'card', 'card', 'card']);
    expect(rowBoxes()).toHaveLength(5);
    expect(rowBoxes()[0]).toHaveAttribute(
      'aria-label',
      'Select change order #0 from Glen Harper, 06/06/2026',
    );
    const bar = screen.getByTestId('report-selection-bar');
    expect(within(bar).getByRole('checkbox', { name: 'Select all reports' })).toBeInTheDocument();
    expect(screen.queryByText('Manager')).toBeNull();

    await user.click(rowBoxOf(19));
    await user.click(rowBoxOf(22));
    expect(selectedCount()).toHaveTextContent('2 selected');
    await user.click(printSelectedButton());
    expect(onPrintSelected).toHaveBeenCalledWith([22, 19]);

    await user.click(selectAllBox());
    expect(selectedCount()).toHaveTextContent('5 selected');
  });

  it('the selection bar is inside the list frame, above the header row', () => {
    restoreMatchMedia = mockMatchMedia(1280);
    renderWithTheme(<SelectableList />);

    const bar = screen.getByTestId('report-selection-bar');
    const header = screen.getByText('Status').parentElement as HTMLElement;
    expect(bar.parentElement).toBe(header.parentElement);
    expect(bar.compareDocumentPosition(header) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(bar).getByRole('button', { name: 'Print selected' })).toBeInTheDocument();
  });
});

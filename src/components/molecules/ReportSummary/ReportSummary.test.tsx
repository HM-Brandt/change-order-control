import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import {
  IdField,
  ReportSummary,
  reportSummaryColumns,
  reportSummaryColumnsSelectable,
  type ReportSummaryProps,
} from '@/components/molecules';
import { renderWithTheme } from '@/test/renderWithTheme';

// Change Order 20 of the fixture (orderDate 2026-06-04, FINALIZED). Molecules may not import
// src/mocks (D15), so the values are repeated here; orderNumber 2 is the plan's example.
const report = {
  orderNumber: 2,
  orderDate: '2026-06-04',
  managerName: 'Daniel Ortega',
  status: 'FINALIZED',
  cost: { state: 'pending' },
  href: '/change-orders/20',
} satisfies Omit<ReportSummaryProps, 'idSlot'>;

function renderReport(props: Partial<ReportSummaryProps> = {}) {
  return renderWithTheme(<ReportSummary {...report} idSlot={<span>ID slot</span>} {...props} />);
}

const variantOf = (container: HTMLElement) =>
  container.querySelector('[data-variant]')?.getAttribute('data-variant');

describe.each(['row', 'card'] as const)('ReportSummary (6.3), variant %s', (variant) => {
  it(`exposes data-variant="${variant}"`, () => {
    const { container } = renderReport({ variant });

    expect(variantOf(container)).toBe(variant);
  });

  it('shows the manager, the date 06/04/2026 (browsing: orderDate 2026-06-04) and "Finalized"', () => {
    renderReport({ variant });

    expect(screen.getByText('Daniel Ortega')).toBeInTheDocument();
    expect(screen.getByText('06/04/2026')).toBeInTheDocument();
    expect(screen.getByText('Finalized')).toBeInTheDocument();
  });

  it('shows "Draft" for a DRAFT report', () => {
    renderReport({ variant, status: 'DRAFT' });

    expect(screen.getByText('Draft')).toBeInTheDocument();
    expect(screen.queryByText('Finalized')).toBeNull();
  });

  it('the open action is a real link "Open change order from Daniel Ortega, 06/04/2026" to the detail URL', () => {
    renderReport({ variant });

    const link = screen.getByRole('link', {
      name: 'Open change order from Daniel Ortega, 06/04/2026',
    });
    expect(link.tagName).toBe('A');
    expect(link).toHaveAttribute('href', '/change-orders/20');
    expect(link).toHaveTextContent(/^Open$/);
  });

  it.each(['', 'not-a-date'])(
    'with orderDate %j the link name is only "Open change order from Daniel Ortega"',
    (orderDate) => {
      renderReport({ variant, orderDate });

      expect(screen.getByRole('link')).toHaveAccessibleName('Open change order from Daniel Ortega');
      expect(screen.getByRole('link')).toHaveTextContent(/^Open$/);
    },
  );

  it('the link name does not contain the ID nor the order number (the ID stays hidden)', () => {
    // An ID and an order number that cannot collide with the date digits (06/04/2026).
    renderReport({
      variant,
      orderNumber: 7,
      href: '/change-orders/731',
      idSlot: <IdField value={731} />,
    });

    const link = screen.getByRole('link');
    expect(link).toHaveAccessibleName('Open change order from Daniel Ortega, 06/04/2026');
    expect(link.getAttribute('aria-label')).not.toContain('731');
    expect(link.getAttribute('aria-label')).not.toContain('#');
    expect(link.getAttribute('aria-label')).not.toContain('7');
  });

  it('renders the idSlot', () => {
    renderReport({ variant, idSlot: <span>ID slot</span> });

    expect(screen.getByText('ID slot')).toBeInTheDocument();
  });

  it('renders an IdField in the idSlot, hidden by default (browsing: the ID is hidden)', async () => {
    const user = userEvent.setup();
    const { container } = renderReport({ variant, idSlot: <IdField value={20} /> });

    expect(screen.getByText('Hidden')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy ID' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Show ID' }));

    expect(screen.queryByText('Hidden')).toBeNull();
    expect(container).toHaveTextContent('20');
  });

  it('shows the "Employee #57" fallback for an unknown manager', () => {
    renderReport({ variant, managerName: 'Employee #57', managerUnknown: true });

    expect(screen.getByText('Employee #57')).toBeInTheDocument();
  });
});

describe('ReportSummary (6.3), layout per variant', () => {
  it('row is the default and shows the bare order number', () => {
    const { container } = renderReport();

    expect(variantOf(container)).toBe('row');
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(container.textContent).not.toContain('Order #');
  });

  it('card labels the order number as "Order #2"', () => {
    renderReport({ variant: 'card' });

    expect(screen.getByText('Order #2')).toBeInTheDocument();
  });

  it('each report link has its own name, so they can be told apart in a list', () => {
    renderWithTheme(
      <ul>
        <li>
          <ReportSummary {...report} idSlot={null} />
        </li>
        <li>
          <ReportSummary
            {...report}
            orderNumber={0}
            orderDate="2026-06-06"
            href="/change-orders/21"
            idSlot={null}
          />
        </li>
      </ul>,
    );

    const [first, second] = screen.getAllByRole('listitem');
    expect(within(first).getByRole('link')).toHaveAccessibleName(
      'Open change order from Daniel Ortega, 06/04/2026',
    );
    expect(within(second).getByRole('link')).toHaveAccessibleName(
      'Open change order from Daniel Ortega, 06/06/2026',
    );
    expect(
      screen.getByRole('link', { name: 'Open change order from Daniel Ortega, 06/06/2026' }),
    ).toHaveAttribute('href', '/change-orders/21');
  });

  it('two reports of different managers on the same date get different link names', () => {
    renderWithTheme(
      <ul>
        <li>
          <ReportSummary {...report} orderNumber={0} idSlot={null} />
        </li>
        <li>
          <ReportSummary
            {...report}
            orderNumber={0}
            managerName="Glen Harper"
            href="/change-orders/22"
            idSlot={null}
          />
        </li>
      </ul>,
    );

    expect(
      screen.getByRole('link', { name: 'Open change order from Daniel Ortega, 06/04/2026' }),
    ).toHaveAttribute('href', '/change-orders/20');
    expect(
      screen.getByRole('link', { name: 'Open change order from Glen Harper, 06/04/2026' }),
    ).toHaveAttribute('href', '/change-orders/22');
  });

  it('exports the column template of the row, shared with the list header', () => {
    // 13.2: a 120px "Cost" column after Status.
    expect(reportSummaryColumns).toBe('minmax(140px, 1.3fr) 100px 90px 110px 120px 150px 90px');
  });
});

// 13.2, spec change-order-browsing "Costo de cada reporte". warning.main is workZone #C2410C and
// text.secondary is asphaltMuted #555E66 in the theme.
const WORK_ZONE = 'rgb(194, 65, 12)';
const ASPHALT_MUTED = 'rgb(85, 94, 102)';

/** The grid cells of the row, in column order (manager, date, #, status, cost, ID, open). */
function rowCells(container: HTMLElement): HTMLElement[] {
  const row = container.querySelector<HTMLElement>('[data-variant="row"]');
  if (!row) throw new Error('No row');
  return [...row.children] as HTMLElement[];
}

describe.each(['row', 'card'] as const)('ReportSummary cost (13.2), variant %s', (variant) => {
  it('spec "Reporte pendiente de costear": pending shows "Pending" in orange with the square marker', () => {
    const { container } = renderReport({ variant, cost: { state: 'pending' } });

    const pending = screen.getByText('Pending');
    expect(pending).toHaveStyle({ color: WORK_ZONE, fontWeight: '600' });
    expect(pending.previousElementSibling).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByText('—')).toBeNull();
    expect(container.textContent).not.toContain('$');
    // Not a plate: "pending costs" is the only orange chip; the only chip is the status.
    expect(container.querySelectorAll('.MuiChip-root')).toHaveLength(1);
    expect(container.querySelector('.MuiChip-root')).toHaveTextContent('Finalized');
  });

  it('spec "Reporte costeado": amount 1250 shows "$1,250.00"', () => {
    const { container } = renderReport({ variant, cost: { state: 'costed', amount: 1250 } });

    expect(screen.getByText('$1,250.00')).toBeInTheDocument();
    expect(screen.queryByText('Pending')).toBeNull();
    expect(screen.queryByText('—')).toBeNull();
    expect(container.querySelector('[aria-hidden="true"]:empty')).toBeNull();
  });

  it('a costed amount keeps the cents and the thousands separator: 2782 → "$2,782.00", 0.5 → "$0.50"', () => {
    const { rerender } = renderReport({ variant, cost: { state: 'costed', amount: 2782 } });
    expect(screen.getByText('$2,782.00')).toBeInTheDocument();

    rerender(
      <ReportSummary
        {...report}
        idSlot={null}
        variant={variant}
        cost={{ state: 'costed', amount: 0.5 }}
      />,
    );
    expect(screen.getByText('$0.50')).toBeInTheDocument();
  });

  it('spec "Borrador sin costo": none shows "—" in the secondary color', () => {
    renderReport({ variant, status: 'DRAFT', cost: { state: 'none' } });

    const none = screen.getByText('—');
    expect(none).toHaveStyle({ color: ASPHALT_MUTED });
    expect(screen.queryByText('Pending')).toBeNull();
  });
});

describe('ReportSummary cost (13.2), placement', () => {
  it('row: the cost is the column right after Status and before the ID', () => {
    const { container } = renderReport({
      variant: 'row',
      cost: { state: 'costed', amount: 1250 },
      idSlot: <span>ID slot</span>,
    });

    const cells = rowCells(container);
    expect(cells).toHaveLength(7);
    expect(cells[3]).toHaveTextContent(/^Finalized$/);
    expect(cells[4]).toHaveTextContent(/^\$1,250\.00$/);
    expect(cells[5]).toHaveTextContent(/^ID slot$/);
  });

  it('row: no "Cost" label inside the row (the list header names the column)', () => {
    renderReport({ variant: 'row', cost: { state: 'pending' } });

    expect(screen.queryByText('Cost')).toBeNull();
  });

  it.each([
    [{ state: 'pending' } as const, 'Pending'],
    [{ state: 'costed', amount: 1250 } as const, '$1,250.00'],
    [{ state: 'none' } as const, '—'],
  ])('card: a "Cost" row between status and ID shows %j as %s', (cost, text) => {
    const { container } = renderReport({ variant: 'card', cost, idSlot: <span>ID slot</span> });

    const label = screen.getByText('Cost');
    expect(label).toHaveStyle({ color: ASPHALT_MUTED });
    const value = label.nextElementSibling as HTMLElement;
    expect(value.textContent).toBe(text);
    // Order in the card: …, status, "Cost", value, ID, Open.
    const card = container.querySelector<HTMLElement>('[data-variant="card"]');
    const cells = [...(card?.children ?? [])] as HTMLElement[];
    const at = cells.indexOf(label);
    expect(cells[at - 1]).toHaveTextContent(/^Finalized$/);
    expect(cells[at + 2]).toHaveTextContent(/^ID slot$/);
  });
});

// 16.4 (D16): the selection checkbox of ReportList goes in `selectSlot`.
const selectBox = <input type="checkbox" aria-label="Select change order #2 from Daniel Ortega" />;

describe('ReportSummary selectSlot (16.4)', () => {
  it('row: without selectSlot nothing changes (7 cells, the same columns)', () => {
    const { container } = renderReport({ variant: 'row', idSlot: <span>ID slot</span> });

    const cells = rowCells(container);
    expect(cells).toHaveLength(7);
    expect(cells[0]).toHaveTextContent(/^Daniel Ortega$/);
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('row: selectSlot is the first cell, before the manager', () => {
    const { container } = renderReport({
      variant: 'row',
      idSlot: <span>ID slot</span>,
      selectSlot: selectBox,
    });

    const cells = rowCells(container);
    expect(cells).toHaveLength(8);
    expect(cells[0]).toContainElement(
      screen.getByRole('checkbox', { name: 'Select change order #2 from Daniel Ortega' }),
    );
    expect(cells[1]).toHaveTextContent(/^Daniel Ortega$/);
    expect(cells[6]).toHaveTextContent(/^ID slot$/);
  });

  it('card: selectSlot is at the top left, next to the manager', () => {
    const { container } = renderReport({ variant: 'card', selectSlot: selectBox });

    const card = container.querySelector<HTMLElement>('[data-variant="card"]');
    const firstCell = card?.firstElementChild as HTMLElement;
    expect(firstCell).toContainElement(
      screen.getByRole('checkbox', { name: 'Select change order #2 from Daniel Ortega' }),
    );
    expect(firstCell).toHaveTextContent(/^Daniel Ortega$/);
    // The date is still the second cell of the card.
    expect(firstCell.nextElementSibling).toHaveTextContent(/^06\/04\/2026$/);
  });

  it('card: without selectSlot the manager is the first cell, as before', () => {
    const { container } = renderReport({ variant: 'card' });

    const card = container.querySelector<HTMLElement>('[data-variant="card"]');
    expect(card?.firstElementChild).toHaveTextContent(/^Daniel Ortega$/);
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('exports the selectable columns: a leading auto column plus the row columns', () => {
    expect(reportSummaryColumnsSelectable).toBe(`auto ${reportSummaryColumns}`);
  });
});

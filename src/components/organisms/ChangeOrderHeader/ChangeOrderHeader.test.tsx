import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ChangeOrderHeader, type ChangeOrderHeaderProps } from '@/components/organisms';
import { changeOrder20, job2408, manager15 } from '@/test/fixtures';
import { renderWithTheme } from '@/test/renderWithTheme';

/** The `<dd>` paired with the `<dt>` `label` (LabeledValue). */
function valueOf(label: string): HTMLElement {
  const value = screen.getByText(label, { selector: 'dt' }).nextElementSibling;
  if (!(value instanceof HTMLElement) || value.tagName !== 'DD') {
    throw new Error(`No <dd> after the <dt> "${label}"`);
  }
  return value;
}

// Spec change-order-detail, "Ver encabezado": Change Order 20 of job 7 (2408), manager 15.
function renderHeader(props: Partial<ChangeOrderHeaderProps> = {}) {
  return renderWithTheme(
    <ChangeOrderHeader
      changeOrderId={changeOrder20.id}
      orderNumber={changeOrder20.orderNumber}
      status={changeOrder20.orderStatus}
      jobId={changeOrder20.jobId}
      job={job2408}
      managerName={manager15.legalName}
      orderDate={changeOrder20.orderDate}
      createdBy={changeOrder20.createdBy}
      createdAt={changeOrder20.createdAt}
      amount={changeOrder20.amount}
      {...props}
    />,
  );
}

describe('ChangeOrderHeader (7.3), Change Order 20', () => {
  it('the h1 is the job name, with the status next to it', () => {
    renderHeader();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Riverside Warehouse$/);
    expect(screen.getByText('Finalized')).toBeInTheDocument();
  });

  it('shows the job number and address of job 7', () => {
    renderHeader();

    expect(valueOf('Job #')).toHaveTextContent(/^2408$/);
    expect(valueOf('Address')).toHaveTextContent(/^742 River Rd, Springfield, IL 62702$/);
  });

  it('shows the manager, 06/04/2026, the order number, the creator and the creation date', () => {
    renderHeader();

    expect(valueOf('Manager')).toHaveTextContent(/^Glen Harper$/);
    expect(valueOf('Order date')).toHaveTextContent(/^06\/04\/2026$/);
    expect(valueOf('Order #')).toHaveTextContent(/^0$/);
    expect(valueOf('Created by')).toHaveTextContent(/^manager@example\.com$/);
    expect(valueOf('Created at')).toHaveTextContent(/^05\/21\/2026 4:42 PM$/);
  });

  it('shows the order total $0.00 for the amount 0 of the fixture', () => {
    renderHeader();

    expect(valueOf('Order total')).toHaveTextContent(/^\$0\.00$/);
  });

  it('shows the amount it receives: 2782 → $2,782.00', () => {
    renderHeader({ amount: '2782' });

    expect(valueOf('Order total')).toHaveTextContent(/^\$2,782\.00$/);
  });

  it('shows the ID 20 visible, with a copy button and no show/hide button', () => {
    renderHeader();

    const id = valueOf('ID');
    expect(within(id).getByText('20')).toBeInTheDocument();
    expect(within(id).getByRole('button', { name: 'Copy ID' })).toBeInTheDocument();
    expect(within(id).queryByRole('button', { name: 'Show ID' })).toBeNull();
    expect(within(id).queryByText('Hidden')).toBeNull();
  });

  it('copying the ID puts 20 in the clipboard and calls onIdCopied', async () => {
    const user = userEvent.setup();
    const onIdCopied = vi.fn();
    renderHeader({ onIdCopied });

    await user.click(screen.getByRole('button', { name: 'Copy ID' }));

    expect(await navigator.clipboard.readText()).toBe('20');
    expect(onIdCopied).toHaveBeenCalledTimes(1);
  });

  it('has no inputs: every value is text', () => {
    renderHeader();

    expect(screen.queryAllByRole('textbox')).toEqual([]);
    expect(screen.queryAllByRole('combobox')).toEqual([]);
    expect(screen.queryAllByRole('spinbutton')).toEqual([]);
    expect(document.querySelectorAll('input, textarea, select')).toHaveLength(0);
  });

  it('never shows "null"', () => {
    const { container } = renderHeader();

    expect(container.textContent).not.toMatch(/null|undefined|NaN/);
  });
});

describe('ChangeOrderHeader (7.3), unknown job and manager', () => {
  it('the h1 is "Unknown job" and Job # shows #<jobId>', () => {
    renderHeader({ job: null, jobId: 8 });

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Unknown job$/);
    expect(valueOf('Job #')).toHaveTextContent(/^#8$/);
    expect(valueOf('Address')).toHaveTextContent(/^—$/);
  });

  it('shows the fallback manager name "Employee #57"', () => {
    renderHeader({ managerName: 'Employee #57', managerUnknown: true });

    expect(valueOf('Manager')).toHaveTextContent(/^Employee #57$/);
  });

  it.each([null, '', '   '])(
    'an existing job with name %j is titled "Job #2408" (not "Unknown job") and Job # shows 2408',
    (name) => {
      renderHeader({ job: { ...job2408, name } });

      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Job #2408$/);
      expect(screen.queryByText('Unknown job')).toBeNull();
      expect(valueOf('Job #')).toHaveTextContent(/^2408$/);
      expect(valueOf('Address')).toHaveTextContent(/^742 River Rd, Springfield, IL 62702$/);
    },
  );

  it.each([null, ''])(
    'an existing job with no name and number %j is titled "Job #77" from the jobId',
    (number) => {
      renderHeader({ jobId: 77, job: { ...job2408, name: null, number } });

      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Job #77$/);
      expect(screen.queryByText('Unknown job')).toBeNull();
      // Job # shows the real (empty) number, not the jobId fallback of an unknown job.
      expect(valueOf('Job #')).toHaveTextContent(/^—$/);
      expect(screen.queryByText('#77')).toBeNull();
    },
  );

  it('an existing job with no name and a whitespace-only number is titled "Job #77"', () => {
    renderHeader({ jobId: 77, job: { ...job2408, name: '', number: '   ' } });

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Job #77$/);
    expect(screen.queryByText('Unknown job')).toBeNull();
  });

  it('the job name wins over the fallback when it exists', () => {
    renderHeader({ jobId: 77, job: { ...job2408, name: 'Oak Plaza Retail', number: null } });

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Oak Plaza Retail$/);
  });

  it('a job with a null address shows "—"', () => {
    renderHeader({ job: { number: '2415', name: 'Oak Plaza Retail', address: null } });

    expect(valueOf('Address')).toHaveTextContent(/^—$/);
  });
});

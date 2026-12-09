import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { JobSummary, jobSummaryColumns, type JobSummaryProps } from '@/components/molecules';
import { renderWithTheme } from '@/test/renderWithTheme';
import type { Job } from '@/types';

// Job 7 of the jobs fixture (src/mocks/fixtures/jobs.ts); molecules may not import src/mocks (D15).
const job2408 = {
  number: '2408',
  name: 'Riverside Warehouse',
  address: '742 River Rd, Springfield, IL 62702',
} satisfies Pick<Job, 'number' | 'name' | 'address'>;

// Job 12 of the fixture: a real job with a null address.
const job2415 = {
  number: '2415',
  name: 'Oak Plaza Retail',
  address: null,
} satisfies Pick<Job, 'number' | 'name' | 'address'>;

function renderJob(props: Partial<JobSummaryProps> = {}) {
  return renderWithTheme(
    <JobSummary jobId={7} job={job2408} reportCount={3} pendingCount={2} {...props} />,
  );
}

const variantOf = (container: HTMLElement) =>
  container.querySelector('[data-variant]')?.getAttribute('data-variant');

describe.each(['row', 'card'] as const)('JobSummary (6.3), variant %s', (variant) => {
  it(`exposes data-variant="${variant}"`, () => {
    const { container } = renderJob({ variant });

    expect(variantOf(container)).toBe(variant);
  });

  it('shows number, name, address, "3 reports" and "2 pending costs" (browsing: 2 FINALIZED with amount 0 and 1 DRAFT)', () => {
    renderJob({ variant });

    expect(screen.getByText(/2408/)).toBeInTheDocument();
    expect(screen.getByText('Riverside Warehouse')).toBeInTheDocument();
    expect(screen.getByText('742 River Rd, Springfield, IL 62702')).toBeInTheDocument();
    expect(screen.getByText('3 reports')).toBeInTheDocument();
    expect(screen.getByText('2 pending costs')).toBeInTheDocument();
  });

  it('with 0 pending shows "All costed" and no pending count', () => {
    renderJob({ variant, reportCount: 1, pendingCount: 0 });

    expect(screen.getByText('All costed')).toBeInTheDocument();
    expect(screen.queryByText(/pending cost/)).toBeNull();
  });

  it('uses the singular for 1 report and 1 pending cost', () => {
    renderJob({ variant, reportCount: 1, pendingCount: 1 });

    expect(screen.getByText('1 report')).toBeInTheDocument();
    expect(screen.getByText('1 pending cost')).toBeInTheDocument();
  });

  it('the pending count uses the orange "pending" plate; "All costed" does not', () => {
    const { container, rerender } = renderJob({ variant });
    expect(container.querySelector('[data-tone="pending"]')).toHaveTextContent('2 pending costs');

    rerender(
      <JobSummary jobId={7} job={job2408} reportCount={1} pendingCount={0} variant={variant} />,
    );
    expect(container.querySelector('[data-tone="pending"]')).toBeNull();
    expect(container.querySelector('[data-tone="done"]')).toHaveTextContent('All costed');
  });

  it('unknown job (null): "#9120", "Unknown job" and "—" for the address', () => {
    const { container } = renderJob({ variant, jobId: 9120, job: null, reportCount: 1 });

    expect(screen.getByText('#9120')).toBeInTheDocument();
    expect(screen.getByText('Unknown job')).toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.getByText('1 report')).toBeInTheDocument();
    expect(container.textContent).not.toContain('null');
    // Unknown jobs are not titled "Job #…".
    expect(container.textContent).not.toContain('Job #');
  });

  it('a null field of a known job shows "—", never "null"', () => {
    const { container } = renderJob({ variant, jobId: 12, job: job2415 });

    expect(screen.getByText(/2415/)).toBeInTheDocument();
    expect(screen.getByText('Oak Plaza Retail')).toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(container.textContent).not.toContain('null');
  });
});

describe('JobSummary (6.3), layout per variant', () => {
  it('row is the default and shows the bare job number', () => {
    const { container } = renderJob();

    expect(variantOf(container)).toBe('row');
    expect(screen.getByText('2408')).toBeInTheDocument();
    expect(container.textContent).not.toContain('Job #');
  });

  it('card titles the job as "Job #2408"', () => {
    renderJob({ variant: 'card' });

    expect(screen.getByText('Job #2408')).toBeInTheDocument();
  });

  it('row keeps the full address in the title (it may be cut with ellipsis)', () => {
    renderJob();

    expect(screen.getByText('742 River Rd, Springfield, IL 62702')).toHaveAttribute(
      'title',
      '742 River Rd, Springfield, IL 62702',
    );
  });

  it('row does not include the expand chevron (it belongs to the organism)', () => {
    renderJob();

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('exports the column template of the row, shared with the list header', () => {
    expect(jobSummaryColumns).toBe('90px minmax(160px, 1.2fr) minmax(200px, 1.6fr) 110px 150px');
  });
});

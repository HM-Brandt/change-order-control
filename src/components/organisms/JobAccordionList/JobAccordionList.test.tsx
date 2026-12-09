import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JobAccordionList, type JobAccordionItem } from '@/components/organisms';
import { job2408 } from '@/test/fixtures';
import { mockMatchMedia } from '@/test/mockMatchMedia';
import { renderWithTheme } from '@/test/renderWithTheme';

// Job 7 (2408) of the jobs fixture, a second job and job 8, which is not in the catalog (unknown job).
const items: JobAccordionItem[] = [
  { jobId: 7, job: job2408, reportCount: 3, pendingCount: 2 },
  {
    jobId: 12,
    job: { number: '2415', name: 'Oak Plaza Retail', address: null },
    reportCount: 1,
    pendingCount: 0,
  },
  { jobId: 8, job: null, reportCount: 1, pendingCount: 1 },
];

const HEADERS = ['Job #', 'Job Name', 'Address', 'Reports', 'Pending costs'];

let restoreMatchMedia: (() => void) | undefined;

function setViewport(width: number) {
  restoreMatchMedia = mockMatchMedia(width);
}

afterEach(() => {
  restoreMatchMedia?.();
  restoreMatchMedia = undefined;
});

function renderList(props: Partial<Parameters<typeof JobAccordionList>[0]> = {}): ReturnType<
  typeof renderWithTheme
> & {
  onToggle: ReturnType<typeof vi.fn>;
  renderExpanded: ReturnType<typeof vi.fn>;
} {
  const onToggle = vi.fn();
  const renderExpanded = vi.fn((jobId: number) => <p>{`Reports of job ${jobId}`}</p>);
  const result = renderWithTheme(
    <JobAccordionList
      items={items}
      expandedJobId={null}
      onToggle={onToggle}
      renderExpanded={renderExpanded}
      {...props}
    />,
  );
  return { ...result, onToggle, renderExpanded };
}

const variants = (container: HTMLElement) =>
  [...container.querySelectorAll('[data-variant]')].map((node) =>
    node.getAttribute('data-variant'),
  );

describe('JobAccordionList (7.2)', () => {
  it('calls renderExpanded only with the expanded jobId', () => {
    setViewport(1280);
    const { renderExpanded } = renderList({ expandedJobId: 12 });

    expect(renderExpanded).toHaveBeenCalled();
    expect(renderExpanded.mock.calls.every(([jobId]) => jobId === 12)).toBe(true);
    expect(screen.getByText('Reports of job 12')).toBeInTheDocument();
    expect(screen.queryByText('Reports of job 7')).toBeNull();
    expect(screen.queryByText('Reports of job 8')).toBeNull();
  });

  it('does not call renderExpanded while no job is expanded', () => {
    setViewport(1280);
    const { renderExpanded } = renderList({ expandedJobId: null });

    expect(renderExpanded).not.toHaveBeenCalled();
  });

  it('marks only the expanded summary as expanded, linked to its details', () => {
    setViewport(1280);
    renderList({ expandedJobId: 7 });

    const expanded = screen.getAllByRole('button', { expanded: true });
    expect(expanded).toHaveLength(1);
    expect(expanded[0]).toHaveTextContent('Riverside Warehouse');
    expect(screen.getAllByRole('button', { expanded: false })).toHaveLength(2);

    const detailsId = expanded[0].getAttribute('aria-controls');
    expect(detailsId).toBeTruthy();
    expect(document.getElementById(detailsId!)).toHaveTextContent('Reports of job 7');
  });

  it('calls onToggle(jobId) when a summary is pressed', async () => {
    setViewport(1280);
    const user = userEvent.setup();
    const { onToggle } = renderList();

    await user.click(screen.getByText('Oak Plaza Retail'));
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(onToggle).toHaveBeenLastCalledWith(12);

    await user.click(screen.getByText('Unknown job'));
    expect(onToggle).toHaveBeenLastCalledWith(8);
  });

  it('calls onToggle(jobId) for the expanded job too (the page decides to close it)', async () => {
    setViewport(1280);
    const user = userEvent.setup();
    const { onToggle } = renderList({ expandedJobId: 7 });

    await user.click(screen.getByText('Riverside Warehouse'));

    expect(onToggle).toHaveBeenCalledWith(7);
  });

  it('at 1280 px shows the column headers and JobSummary rows', () => {
    setViewport(1280);
    const { container } = renderList();

    for (const header of HEADERS) {
      expect(screen.getByText(header)).toBeInTheDocument();
    }
    expect(variants(container)).toEqual(['row', 'row', 'row']);
    expect(screen.getByRole('region', { name: 'Jobs with change orders' })).toBeInTheDocument();
  });

  it('at 375 px (matchMedia simulated) uses cards and has no column headers', () => {
    setViewport(375);
    const { container } = renderList();

    expect(variants(container)).toEqual(['card', 'card', 'card']);
    for (const header of HEADERS) {
      expect(screen.queryByText(header)).toBeNull();
    }
    expect(screen.getByRole('region', { name: 'Jobs with change orders' })).toBeInTheDocument();
  });

  it('switches at md (900 px): 899 px is cards, 900 px is the table', () => {
    setViewport(899);
    const narrow = renderList();
    expect(variants(narrow.container)).toEqual(['card', 'card', 'card']);
    narrow.unmount();
    restoreMatchMedia?.();

    setViewport(900);
    const wide = renderList();
    expect(variants(wide.container)).toEqual(['row', 'row', 'row']);
  });

  it('shows the unknown job as "Unknown job" with #<jobId>', () => {
    setViewport(1280);
    renderList();

    expect(screen.getByText('Unknown job')).toBeInTheDocument();
    expect(screen.getByText('#8')).toBeInTheDocument();
  });

  it('renders nothing with no items', () => {
    setViewport(1280);
    const { container, renderExpanded } = renderList({ items: [], expandedJobId: 7 });

    expect(container).toBeEmptyDOMElement();
    expect(renderExpanded).not.toHaveBeenCalled();
  });
});

import { configure, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/react-query';
import { setupServer } from 'msw/node';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Providers } from '@/app/providers';
import { routes } from '@/app/router';
import { createCostsStore, type CostsStore } from '@/mocks';
import { changeOrder20, changeOrders } from '@/mocks/fixtures/changeOrders';
import { changeOrder20Costs } from '@/mocks/fixtures/costs';
import { mockMatchMedia } from '@/test/mockMatchMedia';
import { listHandlers, seedCosts } from '@/test/listServer';
import { PRELOAD_TIMEOUT, preloadRoutePages } from '@/test/preloadPages';

// Integration tests of the "Cost" column of an expanded job (group 13, task 13.3, spec
// change-order-browsing "Costo de cada reporte"): the real routes in a memory router, the app's
// Providers with a test QueryClient (no retries) and MSW with the real fixtures plus the costs
// mock over a store that is new in every test (D14).
//
// Fixtures: job 7 ("Riverside Warehouse", #2408) has 18 orders: 15 FINALIZED at amount 0 and
// 3 DRAFT at 0. Change Order 20 (Glen Harper, 06/04/2026) is one of the FINALIZED at 0. Job 8
// (not in the job catalog) has order 7, FINALIZED at amount 1.

// Whole-app renders that type a cost line: with every suite running in parallel they can pass
// the default 5 s per test and 1 s per findBy, so this file gets more room for both.
vi.setConfig({ testTimeout: 30_000 });
configure({ asyncUtilTimeout: 5_000 });

const server = setupServer();
let store: CostsStore;

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
// The pages are lazy chunks of the router (12.5): load them once, so no findBy waits for the transform.
beforeAll(preloadRoutePages, PRELOAD_TIMEOUT);
beforeEach(() => {
  store = createCostsStore();
  localStorage.setItem('auth_token', 'test-token');
  server.use(...listHandlers(store));
});
afterEach(() => {
  server.resetHandlers();
  localStorage.clear();
});
afterAll(() => server.close());

let restoreMatchMedia: (() => void) | undefined;
afterEach(() => {
  restoreMatchMedia?.();
  restoreMatchMedia = undefined;
});

function renderApp(path = '/') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const user = userEvent.setup({ delay: null });
  render(
    <Providers queryClient={queryClient}>
      <RouterProvider router={router} />
    </Providers>,
  );
  return { router, user };
}

const jobsRegion = () => screen.findByRole('region', { name: 'Jobs with change orders' });
const job2408Button = () => screen.getByRole('button', { name: /Riverside Warehouse/ });
const unknownJobButton = () => screen.getByRole('button', { name: /Unknown job/ });

/** `'2026-06-04'` → `'06/04/2026'`, computed here independently of lib/format. */
function usDate(iso: string): string {
  const [year, month, day] = iso.split('-');
  return `${month}/${day}/${year}`;
}

/** The list item of a report, found through its "Open" link (the ID is hidden). */
function reportItem(managerName: string, isoDate: string): HTMLElement {
  const link = screen.getByRole('link', {
    name: `Open change order from ${managerName}, ${usDate(isoDate)}`,
  });
  const item = link.closest('li');
  if (!item) throw new Error('The report link is not inside a list item');
  return item;
}

const changeOrder20Item = () => reportItem('Glen Harper', changeOrder20.orderDate);

/** The report's list item by its id, through the href of its "Open" link. */
function itemById(id: number): HTMLElement {
  const item = screen.getAllByRole('listitem').find(
    (li) =>
      within(li)
        .queryByRole('link', { name: /^Open change order from/ })
        ?.getAttribute('href') === `/change-orders/${id}`,
  );
  if (!item) throw new Error(`No list item for change order ${id}`);
  return item;
}

async function expandJob2408(user: ReturnType<typeof userEvent.setup>) {
  await jobsRegion();
  await user.click(job2408Button());
  await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(18));
}

describe('ChangeOrderListPage: the "Cost" column (13.3)', () => {
  it('spec "Reporte pendiente de costear": every FINALIZED report of job 2408 at amount 0 shows "Pending"; Change Order 20 among them', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    const { user } = renderApp('/');
    await expandJob2408(user);

    // The column header of the expanded job.
    expect(screen.getByText('Cost')).toBeInTheDocument();
    // The same 15 as the job's "15 pending costs".
    expect(screen.getByText('15 pending costs')).toBeInTheDocument();
    expect(screen.getAllByText('Pending')).toHaveLength(15);

    const job7 = changeOrders.filter((order) => order.jobId === 7);
    for (const order of job7) {
      const item = itemById(order.id);
      if (order.orderStatus === 'FINALIZED') {
        expect(within(item).getByText('Pending'), `order ${order.id}`).toBeInTheDocument();
        expect(within(item).queryByText('—'), `order ${order.id}`).toBeNull();
      } else {
        expect(within(item).queryByText('Pending'), `order ${order.id}`).toBeNull();
      }
    }

    const item20 = changeOrder20Item();
    expect(within(item20).getByText('Finalized')).toBeInTheDocument();
    expect(within(item20).getByText('Pending')).toBeInTheDocument();
    expect(item20.textContent).not.toContain('$');
  });

  it('spec "Borrador sin costo": the 3 DRAFT reports of job 2408 at amount 0 show "—"', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    const { user } = renderApp('/');
    await expandJob2408(user);

    const drafts = changeOrders.filter(
      (order) => order.jobId === 7 && order.orderStatus === 'DRAFT',
    );
    expect(drafts).toHaveLength(3);
    for (const order of drafts) {
      const item = itemById(order.id);
      expect(within(item).getByText('Draft')).toBeInTheDocument();
      expect(within(item).getByText('—'), `order ${order.id}`).toBeInTheDocument();
    }
    // Only those three reports: the FINALIZED ones show "Pending". (The unknown job's row has its
    // own "—" for the address, outside the reports.)
    const dashes = screen.getAllByRole('listitem').filter((li) => within(li).queryByText('—'));
    expect(dashes).toHaveLength(3);
  });

  it('spec "Reporte costeado": order 7 of job 8 (FINALIZED, amount 1) shows "$1.00", not "Pending"', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    const { user } = renderApp('/');
    await jobsRegion();

    await user.click(unknownJobButton());

    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(1));
    const item = itemById(7);
    expect(within(item).getByText('$1.00')).toBeInTheDocument();
    expect(within(item).queryByText('Pending')).toBeNull();
    expect(within(item).queryByText('—')).toBeNull();
  });

  it('Change Order 20 with its costs already saved ($2,782.00) shows the amount, and the job counts 14 pending', async () => {
    seedCosts(store, changeOrder20, changeOrder20Costs);
    restoreMatchMedia = mockMatchMedia(1280);
    const { user } = renderApp('/');
    await jobsRegion();
    expect(screen.getByText('14 pending costs')).toBeInTheDocument();

    await expandJob2408(user);

    const item20 = changeOrder20Item();
    expect(within(item20).getByText('$2,782.00')).toBeInTheDocument();
    expect(within(item20).queryByText('Pending')).toBeNull();
    expect(screen.getAllByText('Pending')).toHaveLength(14);
  });

  it('17.2: Change Order 20 saved with 5 % "Taxes" shows the amount with the adjustment ($2,921.10), not the subtotal', async () => {
    seedCosts(store, changeOrder20, {
      ...changeOrder20Costs,
      adjustmentPercent: 5,
      adjustmentLabel: 'Taxes',
    });
    restoreMatchMedia = mockMatchMedia(1280);
    const { user } = renderApp('/');
    await jobsRegion();
    expect(screen.getByText('14 pending costs')).toBeInTheDocument();

    await expandJob2408(user);

    const item20 = changeOrder20Item();
    expect(within(item20).getByText('$2,921.10')).toBeInTheDocument();
    expect(within(item20).queryByText('$2,782.00')).toBeNull();
    expect(within(item20).queryByText('Pending')).toBeNull();
  });

  it('at 375 px the report card carries a "Cost" row with "Pending" for Change Order 20', async () => {
    restoreMatchMedia = mockMatchMedia(375);
    const { user } = renderApp('/');
    await expandJob2408(user);

    const item20 = changeOrder20Item();
    expect(item20.querySelector('[data-variant="card"]')).not.toBeNull();
    expect(within(item20).getByText('Cost')).toBeInTheDocument();
    expect(within(item20).getByText('Pending')).toBeInTheDocument();
    // Every card has its own "Cost" label; there is no column header in cards.
    expect(screen.getAllByText('Cost')).toHaveLength(18);
  });

  it('spec "Costo actualizado después de guardar": after saving 1 × 6 × 117 on Change Order 20 and going back, its row shows "$702.00" and the job counts one pending less', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    const { router, user } = renderApp('/');
    await expandJob2408(user);
    expect(within(changeOrder20Item()).getByText('Pending')).toBeInTheDocument();
    expect(screen.getByText('15 pending costs')).toBeInTheDocument();

    // Open Change Order 20 from its row.
    await user.click(
      within(changeOrder20Item()).getByRole('link', { name: /^Open change order from/ }),
    );
    await waitFor(() => expect(router.state.location.pathname).toBe('/change-orders/20'));
    // The detail remounts its layout when the costs arrive: query everything after that.
    await waitFor(() => {
      expect(screen.getByRole('region', { name: 'Costs' })).toBeInTheDocument();
      expect(screen.queryByRole('progressbar', { name: 'Loading costs…' })).toBeNull();
    });

    // Task 19: a Foreman line 1 × 6 × 117 → $702.00.
    const costs = screen.getByRole('region', { name: 'Costs' });
    const task19 = within(costs)
      .getAllByRole('region')
      .find((region) => region.dataset.taskId === '19');
    if (!task19) throw new Error('No cost editor for task 19');
    await user.click(within(task19).getByRole('button', { name: 'Add line' }));
    const line = within(task19).getByRole('group', { name: 'Line 1' });
    await user.selectOptions(within(line).getByRole('combobox', { name: 'Category' }), 'FOREMAN');
    await user.type(within(line).getByRole('textbox', { name: 'Quantity' }), '1');
    await user.type(within(line).getByRole('textbox', { name: 'Hours' }), '6');
    await user.type(within(line).getByRole('textbox', { name: 'Rate' }), '117');
    await user.click(screen.getByRole('button', { name: 'Save costs' }));
    expect(await screen.findByText('Costs saved')).toBeInTheDocument();

    // Back to the list: job 2408 is still expanded and Change Order 20 shows its amount.
    await user.click(screen.getByRole('link', { name: 'Back to jobs' }));
    await jobsRegion();
    expect(router.state.location.pathname).toBe('/');
    expect(await screen.findByText('14 pending costs')).toBeInTheDocument();
    await waitFor(() =>
      expect(within(changeOrder20Item()).getByText('$702.00')).toBeInTheDocument(),
    );
    expect(within(changeOrder20Item()).queryByText('Pending')).toBeNull();
    expect(screen.getAllByText('Pending')).toHaveLength(14);
  });
});

import { act, configure, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/react-query';
import { http, HttpResponse, type JsonBodyType } from 'msw';
import { setupServer } from 'msw/node';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Providers } from '@/app/providers';
import { routes } from '@/app/router';
import { changeOrder20, changeOrders } from '@/mocks/fixtures/changeOrders';
import { terminatedEmployee } from '@/mocks/fixtures/employees';
import { job2408 } from '@/mocks/fixtures/jobs';
import { mockMatchMedia } from '@/test/mockMatchMedia';
import { errorResponse, listHandlers, listUrls } from '@/test/listServer';
import type { ChangeOrderResponseDTO } from '@/types';
import { PRELOAD_TIMEOUT, preloadRoutePages } from '@/test/preloadPages';

// Integration tests of the job list page (group 9): the real routes in a memory router, the app's
// Providers with a test QueryClient (no retries) and MSW with the real fixtures (D14).

// Whole-app renders: with every suite running in parallel, a full expand-and-copy flow can pass
// the default 5 s per test and 1 s per findBy, so this file gets more room for both.
vi.setConfig({ testTimeout: 20_000 });
configure({ asyncUtilTimeout: 5_000 });

const server = setupServer();

type Hits = { jobs: number; employees: number; all: number; byJob: Record<number, number> };
let hits: Hits;

/** Counts every list request, whichever handler answers it. */
function countRequest(request: Request) {
  const path = new URL(request.url).pathname;
  if (path.endsWith('/api/v1/job')) hits.jobs += 1;
  else if (path.endsWith('/api/v1/employee')) hits.employees += 1;
  else if (path.endsWith('/change-order/all')) hits.all += 1;
  else {
    const match = /\/change-order\/job\/(\d+)$/.exec(path);
    if (match) {
      const jobId = Number(match[1]);
      hits.byJob[jobId] = (hits.byJob[jobId] ?? 0) + 1;
    }
  }
}

server.events.on('request:start', ({ request }) => countRequest(request));

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
// The pages are lazy chunks of the router (12.5): load them once, so no findBy waits for the transform.
beforeAll(preloadRoutePages, PRELOAD_TIMEOUT);
beforeEach(() => {
  hits = { jobs: 0, employees: 0, all: 0, byJob: {} };
  localStorage.setItem('auth_token', 'test-token');
  server.use(...listHandlers());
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
  const user = userEvent.setup();
  render(
    <Providers queryClient={queryClient}>
      <RouterProvider router={router} />
    </Providers>,
  );
  return { router, queryClient, user };
}

const jobsRegion = () => screen.findByRole('region', { name: 'Jobs with change orders' });
const searchInput = () => screen.getByLabelText('Search jobs');
/** The summary button of a job; its accessible name is the whole JobSummary text. */
const jobButton = (text: RegExp) => screen.getByRole('button', { name: text });
const job2408Button = () => jobButton(/Riverside Warehouse/);
const unknownJobButton = () => jobButton(/Unknown job/);
const searchParam = (router: { state: { location: { search: string } } }, key: string) =>
  new URLSearchParams(router.state.location.search).get(key);

/** `'2026-06-04'` → `'06/04/2026'`, computed here independently of lib/format. */
function usDate(iso: string): string {
  const [year, month, day] = iso.split('-');
  return `${month}/${day}/${year}`;
}

/** The reports of job 7 in the expected order: newest first, same date → higher id first. */
function expectedJob7Order(): ChangeOrderResponseDTO[] {
  return changeOrders
    .filter((order) => order.jobId === 7)
    .sort((a, b) =>
      a.orderDate === b.orderDate ? b.id - a.id : a.orderDate < b.orderDate ? 1 : -1,
    );
}

const managerNames: Record<number, string> = {
  1: 'Chris Walker',
  7: 'Dana Holt',
  9: 'Elliot Banks',
  11: 'Frankie Moss',
  15: 'Glen Harper',
  31: 'Harley Stone',
  41: 'Indy Vaughn',
};

async function expandJob2408(user: ReturnType<typeof userEvent.setup>) {
  await jobsRegion();
  await user.click(job2408Button());
  // 18 reports of job 7 once loaded.
  await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(18));
}

describe('ChangeOrderListPage: list (9.2)', () => {
  it('shows the title, the search field and only the jobs with change orders', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    renderApp('/');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Change orders by job' }),
    ).toBeInTheDocument();
    expect(searchInput()).toHaveAttribute('placeholder', 'Search job #, name or address');

    const list = await jobsRegion();
    // Job 7 ("2408") and job 8 (unknown); jobs 1 and 12 have no change orders.
    expect(within(list).getAllByRole('button', { expanded: false })).toHaveLength(2);
    expect(within(list).getByText('Riverside Warehouse')).toBeInTheDocument();
    expect(within(list).getByText('2408')).toBeInTheDocument();
    expect(within(list).getByText('742 River Rd, Springfield, IL 62702')).toBeInTheDocument();
    expect(within(list).getByText('18 reports')).toBeInTheDocument();
    expect(within(list).getByText('15 pending costs')).toBeInTheDocument();
    expect(screen.queryByText('Maple Street Offices')).toBeNull();
    expect(screen.queryByText('Oak Plaza Retail')).toBeNull();
    expect(screen.queryByText('2402')).toBeNull();
    expect(screen.queryByText('2415')).toBeNull();
  });

  it('a change order of a job missing from the catalog shows "#8", "Unknown job" and "—"', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    renderApp('/');

    await jobsRegion();
    const unknown = unknownJobButton();
    expect(within(unknown).getByText('#8')).toBeInTheDocument();
    expect(within(unknown).getByText('Unknown job')).toBeInTheDocument();
    expect(within(unknown).getByText('—')).toBeInTheDocument();
    expect(within(unknown).getByText('1 report')).toBeInTheDocument();
    expect(within(unknown).getByText('All costed')).toBeInTheDocument();
  });

  it('jobs are ordered by number, the unknown job last', async () => {
    renderApp('/');

    const list = await jobsRegion();
    const names = within(list)
      .getAllByRole('button', { expanded: false })
      .map((button) => button.textContent);
    expect(names[0]).toContain('Riverside Warehouse');
    expect(names[1]).toContain('Unknown job');
  });

  it('15.1, spec "Orden de la lista": jobs 2402, 2415 and 2408 show as 2415, 2408, 2402, the unknown job last', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    // The fixture only has orders of job 7 (2408) and job 8 (unknown): one more order for job 1
    // (2402) and one for job 12 (2415), in this test only.
    const order7 = changeOrders.find((order) => order.id === 7);
    if (!order7) throw new Error('Fixture change order 7 not found');
    const extra: ChangeOrderResponseDTO[] = [
      { ...order7, id: 901, jobId: 1 },
      { ...order7, id: 902, jobId: 12 },
    ];
    server.use(
      http.get(listUrls.all, () => HttpResponse.json([...extra, ...changeOrders] as JsonBodyType)),
    );
    renderApp('/');

    const list = await jobsRegion();
    const summaries = within(list).getAllByRole('button', { expanded: false });
    expect(summaries).toHaveLength(4);
    const order = summaries.map((button) =>
      ['2415', '2408', '2402', 'Unknown job'].find((label) =>
        within(button).queryByText(label, { exact: true }),
      ),
    );
    expect(order).toEqual(['2415', '2408', '2402', 'Unknown job']);
    expect(summaries[0]).toHaveTextContent('Oak Plaza Retail');
    expect(summaries[1]).toHaveTextContent('Riverside Warehouse');
    expect(summaries[2]).toHaveTextContent('Maple Street Offices');
  });

  it('15.1: filtering keeps the descending order ("24" → 2415, 2408, 2402)', async () => {
    const order7 = changeOrders.find((order) => order.id === 7);
    if (!order7) throw new Error('Fixture change order 7 not found');
    server.use(
      http.get(listUrls.all, () =>
        HttpResponse.json([
          { ...order7, id: 901, jobId: 1 },
          ...changeOrders,
          { ...order7, id: 902, jobId: 12 },
        ] as JsonBodyType),
      ),
    );
    const { user } = renderApp('/');
    await jobsRegion();

    await user.type(searchInput(), '24');

    const list = await jobsRegion();
    await waitFor(() =>
      expect(within(list).getAllByRole('button', { expanded: false })).toHaveLength(3),
    );
    const names = within(list)
      .getAllByRole('button', { expanded: false })
      .map((button) => button.textContent ?? '');
    expect(names[0]).toContain('Oak Plaza Retail');
    expect(names[1]).toContain('Riverside Warehouse');
    expect(names[2]).toContain('Maple Street Offices');
  });

  it('shows the column headers "Job #", "Job Name", "Address" and "Reports" at 1280 px', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    renderApp('/');

    const list = await jobsRegion();
    for (const header of ['Job #', 'Job Name', 'Address', 'Reports', 'Pending costs']) {
      expect(within(list).getByText(header)).toBeInTheDocument();
    }
    expect(list.querySelectorAll('[data-variant="row"]')).toHaveLength(2);
  });

  it('spec "Servicio lento": shows "Loading jobs…" until /api/v1/job answers', async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.get(listUrls.jobs, async () => {
        await gate;
        return HttpResponse.json([job2408] as JsonBodyType);
      }),
    );
    renderApp('/');

    expect(await screen.findByRole('progressbar', { name: 'Loading jobs…' })).toBeInTheDocument();
    expect(screen.getByText('Loading jobs…')).toBeInTheDocument();
    // The search field is there while loading.
    expect(searchInput()).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Jobs with change orders' })).toBeNull();

    release();

    expect(await jobsRegion()).toBeInTheDocument();
    expect(screen.queryByRole('progressbar', { name: 'Loading jobs…' })).toBeNull();
  });

  it('spec "Servicio caído": /change-order/all 500 shows the error and Retry recovers the list', async () => {
    let failAll = true;
    server.use(
      http.get(listUrls.all, () => {
        if (failAll) return errorResponse(500, 'Change orders are down');
        return undefined;
      }),
    );
    const { user } = renderApp('/');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent("Couldn't load the job list.");
    expect(alert).toHaveTextContent('Check your connection, then retry.');
    expect(screen.queryByRole('region', { name: 'Jobs with change orders' })).toBeNull();
    expect(hits).toMatchObject({ jobs: 1, employees: 1, all: 1 });

    failAll = false;
    await user.click(within(alert).getByRole('button', { name: 'Retry' }));

    const list = await jobsRegion();
    expect(within(list).getByText('Riverside Warehouse')).toBeInTheDocument();
    expect(screen.queryByText("Couldn't load the job list.")).toBeNull();
    // Only the failed query is retried.
    expect(hits).toMatchObject({ jobs: 1, employees: 1, all: 2 });
  });

  it.each(['jobs', 'employees'] as const)(
    'a failed %s query also shows the list error with Retry',
    async (endpoint) => {
      server.use(http.get(listUrls[endpoint], () => errorResponse(500)));
      renderApp('/');

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent("Couldn't load the job list.");
      expect(within(alert).getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    },
  );

  it('with no change orders at all shows "There are no change orders yet."', async () => {
    server.use(http.get(listUrls.all, () => HttpResponse.json([])));
    renderApp('/');

    expect(await screen.findByText('There are no change orders yet.')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Jobs with change orders' })).toBeNull();
  });
});

describe('ChangeOrderListPage: live filter and ?q= (9.3)', () => {
  it('typing "2408" leaves only that job and writes ?q=2408 without adding history', async () => {
    const { router, user } = renderApp('/');
    await jobsRegion();

    await user.type(searchInput(), '2408');

    const list = await jobsRegion();
    expect(within(list).getAllByRole('button', { expanded: false })).toHaveLength(1);
    expect(within(list).getByText('Riverside Warehouse')).toBeInTheDocument();
    expect(screen.queryByText('Unknown job')).toBeNull();
    expect(router.state.location.search).toBe('?q=2408');
    expect(router.state.historyAction).toBe('REPLACE');
  });

  it('filters while typing: after "24" the unknown job is already gone', async () => {
    const { user } = renderApp('/');
    await jobsRegion();

    await user.type(searchInput(), '24');

    expect(screen.queryByText('Unknown job')).toBeNull();
    expect(screen.getByText('Riverside Warehouse')).toBeInTheDocument();
  });

  it('opening /?q=2408 (reload) keeps the filter: the field says "2408" and only that job shows', async () => {
    renderApp('/?q=2408');

    const list = await jobsRegion();
    expect(searchInput()).toHaveValue('2408');
    expect(within(list).getAllByRole('button', { expanded: false })).toHaveLength(1);
    expect(within(list).getByText('Riverside Warehouse')).toBeInTheDocument();
    expect(screen.queryByText('Unknown job')).toBeNull();
  });

  it.each(['RIVERSIDE', 'rívérside', 'river rd', 'Springfield, IL 62702'])(
    'finds job 2408 ignoring case and accents: "%s"',
    async (query) => {
      const { user } = renderApp('/');
      await jobsRegion();

      await user.type(searchInput(), query);

      const list = await jobsRegion();
      expect(within(list).getAllByRole('button', { expanded: false })).toHaveLength(1);
      expect(within(list).getByText('Riverside Warehouse')).toBeInTheDocument();
    },
  );

  it('spec "Búsqueda sin resultados": "No matching jobs", and "Clear search" restores the list and removes q', async () => {
    const { router, user } = renderApp('/');
    await jobsRegion();

    await user.type(searchInput(), 'zzz');

    const message = await screen.findByRole('status');
    expect(message).toHaveTextContent('No matching jobs');
    expect(message).toHaveTextContent('No job number, name or address contains "zzz".');
    expect(screen.queryByRole('region', { name: 'Jobs with change orders' })).toBeNull();
    expect(router.state.location.search).toBe('?q=zzz');

    await user.click(within(message).getByRole('button', { name: 'Clear search' }));

    const list = await jobsRegion();
    expect(within(list).getAllByRole('button', { expanded: false })).toHaveLength(2);
    expect(searchInput()).toHaveValue('');
    expect(router.state.location.search).toBe('');
  });

  it('the search field keeps its focus when the content switches to "No matching jobs"', async () => {
    const { user } = renderApp('/');
    await jobsRegion();

    await user.type(searchInput(), 'zzz');

    await screen.findByText('No matching jobs');
    expect(searchInput()).toHaveFocus();
  });

  it('the expanded job outside the filter is hidden but ?job= is kept', async () => {
    const { router, user } = renderApp('/?job=8');
    await jobsRegion();

    await user.type(searchInput(), '2408');

    expect(screen.queryByText('Unknown job')).toBeNull();
    expect(searchParam(router, 'job')).toBe('8');
    expect(searchParam(router, 'q')).toBe('2408');
  });
});

describe('ChangeOrderListPage: lazy expansion and ?job= (9.4)', () => {
  it('requests /change-order/job/7 only when job 2408 is expanded, showing "Loading reports…"', async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.get(listUrls.byJob, async () => {
        await gate;
        return undefined;
      }),
    );
    const { user } = renderApp('/');
    await jobsRegion();
    expect(hits.byJob).toEqual({});

    await user.click(job2408Button());

    expect(
      await screen.findByRole('progressbar', { name: 'Loading reports…' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Loading reports…')).toBeInTheDocument();
    release();
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(18));
    expect(hits.byJob).toEqual({ 7: 1 });
  });

  it('closing and opening again asks only once (cache within the staleTime)', async () => {
    const { user } = renderApp('/');
    await expandJob2408(user);

    await user.click(job2408Button());
    await waitFor(() => expect(screen.queryAllByRole('listitem')).toHaveLength(0));
    await user.click(job2408Button());

    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(18));
    expect(screen.queryByRole('progressbar', { name: 'Loading reports…' })).toBeNull();
    expect(hits.byJob).toEqual({ 7: 1 });
  });

  it('writes ?job=7 when expanding and removes it when closing', async () => {
    const { router, user } = renderApp('/');
    await expandJob2408(user);

    expect(router.state.location.search).toBe('?job=7');
    expect(job2408Button()).toHaveAttribute('aria-expanded', 'true');

    await user.click(job2408Button());

    await waitFor(() => expect(router.state.location.search).toBe(''));
    expect(job2408Button()).toHaveAttribute('aria-expanded', 'false');
  });

  it('opening /?job=7 expands job 2408 and loads its reports', async () => {
    renderApp('/?job=7');

    await jobsRegion();
    expect(job2408Button()).toHaveAttribute('aria-expanded', 'true');
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(18));
    expect(hits.byJob).toEqual({ 7: 1 });
  });

  it('spec "Expandir un job": reports newest first, with manager, MM/DD/YYYY date, order # and status', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    const { user } = renderApp('/');
    await expandJob2408(user);

    const items = screen.getAllByRole('listitem');
    const expected = expectedJob7Order();
    expect(items).toHaveLength(expected.length);
    items.forEach((item, index) => {
      const order = expected[index];
      const status = order.orderStatus === 'FINALIZED' ? 'Finalized' : 'Draft';
      expect(item.textContent, `report ${order.id}`).toContain(
        `${managerNames[order.employeeId]}${usDate(order.orderDate)}${order.orderNumber}${status}`,
      );
      expect(within(item).getByRole('link', { name: /^Open change order from/ })).toHaveAttribute(
        'href',
        `/change-orders/${order.id}`,
      );
    });
    // The newest is Change Order 24 (06/10/2026); the oldest, 17 (05/14/2026).
    expect(items[0].textContent).toContain('06/10/2026');
    expect(items[items.length - 1].textContent).toContain('05/14/2026');
  });

  it('spec "Fecha de orden": Change Order 20 (2026-06-04) shows 06/04/2026 and its manager', async () => {
    const { user } = renderApp('/');
    await expandJob2408(user);

    const open = screen.getByRole('link', {
      name: 'Open change order from Glen Harper, 06/04/2026',
    });
    expect(open).toHaveAttribute('href', `/change-orders/${changeOrder20.id}`);
    const item = open.closest('li');
    expect(item).not.toBeNull();
    expect(within(item as HTMLElement).getByText('06/04/2026')).toBeInTheDocument();
    expect(within(item as HTMLElement).getByText('Glen Harper')).toBeInTheDocument();
    expect(within(item as HTMLElement).getByText('Finalized')).toBeInTheDocument();
  });

  it('spec "Gerente dado de baja": the Terminated employee 41 still shows by name', async () => {
    const { user } = renderApp('/');
    await expandJob2408(user);

    const name = `${terminatedEmployee.firstName} ${terminatedEmployee.lastName}`;
    // Orders 13, 14 and 21.
    expect(screen.getAllByText(name)).toHaveLength(3);
    expect(
      screen.getByRole('link', { name: `Open change order from ${name}, 06/06/2026` }),
    ).toBeInTheDocument();
  });

  it('spec "Empleado inexistente": an unknown employeeId shows "Employee #99"', async () => {
    const order7 = changeOrders.find((order) => order.id === 7);
    if (!order7) throw new Error('Fixture change order 7 not found');
    server.use(
      http.get(listUrls.byJob, ({ params }) =>
        params.jobId === '8'
          ? HttpResponse.json([{ ...order7, employeeId: 99 }] as JsonBodyType)
          : undefined,
      ),
    );
    const { user } = renderApp('/');
    await jobsRegion();

    await user.click(unknownJobButton());

    expect(await screen.findByText('Employee #99')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Open change order from Employee #99, 05/20/2026' }),
    ).toHaveAttribute('href', '/change-orders/7');
  });

  it('spec "Error al cargar los reportes": error and Retry inside the row; Retry loads them', async () => {
    let fail = true;
    server.use(http.get(listUrls.byJob, () => (fail ? errorResponse(500) : undefined)));
    const { user } = renderApp('/');
    await jobsRegion();

    await user.click(job2408Button());

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent("Couldn't load this job's reports.");
    // The error lives inside the expanded job, the list stays.
    const list = await jobsRegion();
    expect(list).toContainElement(alert);
    expect(unknownJobButton()).toBeInTheDocument();

    fail = false;
    await user.click(within(alert).getByRole('button', { name: 'Retry' }));

    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(18));
    expect(screen.queryByText("Couldn't load this job's reports.")).toBeNull();
    expect(hits.byJob).toEqual({ 7: 2 });
  });

  it('a job that fails to load does not break the others: job 8 still expands', async () => {
    server.use(
      http.get(listUrls.byJob, ({ params }) =>
        params.jobId === '7' ? errorResponse(500) : undefined,
      ),
    );
    const { router, user } = renderApp('/');
    await jobsRegion();

    await user.click(job2408Button());
    expect(await screen.findByText("Couldn't load this job's reports.")).toBeInTheDocument();

    await user.click(unknownJobButton());

    expect(
      await screen.findByRole('link', { name: 'Open change order from Harley Stone, 05/20/2026' }),
    ).toHaveAttribute('href', '/change-orders/7');
    expect(router.state.location.search).toBe('?job=8');
    expect(screen.queryByRole('progressbar', { name: 'Loading jobs…' })).toBeNull();
  });
});

describe('ChangeOrderListPage: ID, copy and open the detail (9.5)', () => {
  let writeText: ReturnType<typeof vi.fn<(text: string) => Promise<void>>>;

  function stubClipboard(impl: (text: string) => Promise<void>) {
    writeText = vi.fn(impl);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
  }

  it('spec "Mostrar el ID": showing one ID does not reveal the others', async () => {
    const { user } = renderApp('/');
    await expandJob2408(user);

    const items = screen.getAllByRole('listitem');
    // Every ID starts hidden.
    expect(screen.getAllByRole('button', { name: 'Show ID' })).toHaveLength(18);

    // The first report is Change Order 24, the second 23.
    await user.click(within(items[0]).getByRole('button', { name: 'Show ID' }));

    expect(within(items[0]).getByText('24')).toBeInTheDocument();
    expect(within(items[0]).getByRole('button', { name: 'Hide ID' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Hide ID' })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'Show ID' })).toHaveLength(17);
    expect(within(items[1]).queryByText('23')).toBeNull();
    expect(within(items[1]).getByText('Hidden')).toBeInTheDocument();
  });

  it('spec "Copiar el ID": copies the real ID and shows "ID copied"', async () => {
    const { user } = renderApp('/');
    await expandJob2408(user);
    stubClipboard(() => Promise.resolve());

    const items = screen.getAllByRole('listitem');
    // Copies even while it is masked.
    await user.click(within(items[0]).getByRole('button', { name: 'Copy ID' }));

    expect(writeText).toHaveBeenCalledWith('24');
    expect(await screen.findByText('ID copied')).toBeInTheDocument();
  });

  it('a clipboard failure shows "Couldn\'t copy the ID"', async () => {
    const { user } = renderApp('/');
    await expandJob2408(user);
    stubClipboard(() => Promise.reject(new Error('Denied')));

    await user.click(screen.getAllByRole('button', { name: 'Copy ID' })[0]);

    expect(await screen.findByText("Couldn't copy the ID")).toBeInTheDocument();
    expect(screen.queryByText('ID copied')).toBeNull();
  });

  it('a new copy replaces the snackbar message (one snackbar)', async () => {
    const { user } = renderApp('/');
    await expandJob2408(user);
    stubClipboard(() => Promise.reject(new Error('Denied')));
    await user.click(screen.getAllByRole('button', { name: 'Copy ID' })[0]);
    await screen.findByText("Couldn't copy the ID");

    stubClipboard(() => Promise.resolve());
    await user.click(screen.getAllByRole('button', { name: 'Copy ID' })[1]);

    expect(await screen.findByText('ID copied')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("Couldn't copy the ID")).toBeNull());
  });

  it('spec "Abrir y volver": Open navigates in the SPA and back keeps q and job', async () => {
    const { router, queryClient, user } = renderApp('/');
    await jobsRegion();
    await user.type(searchInput(), '2408');
    await user.click(job2408Button());
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(18));
    expect(router.state.location.search).toBe('?q=2408&job=7');

    await user.click(
      screen.getByRole('link', { name: 'Open change order from Glen Harper, 06/04/2026' }),
    );

    // Navigated inside the same router: no document load, the cache is intact. The detail of
    // Change Order 20 is titled by its job (group 10). The detail remounts its layout when the
    // costs arrive (group 11), so the h1 is looked up and checked in the same step.
    await waitFor(() =>
      expect(
        screen.getByRole('heading', { level: 1, name: 'Riverside Warehouse' }),
      ).toBeInTheDocument(),
    );
    expect(router.state.location.pathname).toBe('/change-orders/20');
    expect(router.state.historyAction).toBe('PUSH');
    expect(queryClient.getQueryData(['co-by-job', 7])).toBeDefined();

    await act(async () => {
      await router.navigate(-1);
    });

    expect(router.state.location.pathname).toBe('/');
    expect(router.state.location.search).toBe('?q=2408&job=7');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Change orders by job' }),
    ).toBeInTheDocument();
    expect(searchInput()).toHaveValue('2408');
    expect(screen.queryByText('Unknown job')).toBeNull();
    expect(job2408Button()).toHaveAttribute('aria-expanded', 'true');
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(18));
    // The reports come from the cache: no new request, no reload.
    expect(hits).toMatchObject({ jobs: 1, employees: 1, all: 1, byJob: { 7: 1 } });
  });
});

describe('ChangeOrderListPage: cards below md (9.6)', () => {
  it('at 375 px jobs are cards, expand, and a report can be opened', async () => {
    restoreMatchMedia = mockMatchMedia(375);
    const { router, user } = renderApp('/');

    const list = await jobsRegion();
    expect(list.querySelectorAll('[data-variant="card"]')).toHaveLength(2);
    expect(list.querySelectorAll('[data-variant="row"]')).toHaveLength(0);
    // No column headers in the card layout; the card carries "Job #2408".
    expect(within(list).queryByText('Job Name')).toBeNull();
    expect(within(list).getByText('Job #2408')).toBeInTheDocument();
    expect(within(list).getByText('742 River Rd, Springfield, IL 62702')).toBeInTheDocument();
    expect(within(list).getByText('18 reports')).toBeInTheDocument();

    await user.click(job2408Button());
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(18));
    for (const item of screen.getAllByRole('listitem')) {
      expect(item.querySelector('[data-variant="card"]')).not.toBeNull();
    }

    await user.click(
      screen.getByRole('link', { name: 'Open change order from Glen Harper, 06/04/2026' }),
    );

    // The detail of Change Order 20 is titled by its job (group 10). The detail remounts its
    // layout when the costs arrive (group 11), so the h1 is looked up and checked in the same step.
    await waitFor(() =>
      expect(
        screen.getByRole('heading', { level: 1, name: 'Riverside Warehouse' }),
      ).toBeInTheDocument(),
    );
    expect(router.state.location.pathname).toBe('/change-orders/20');
  });

  it('at 768 px (tablet) jobs are still cards', async () => {
    restoreMatchMedia = mockMatchMedia(768);
    renderApp('/');

    const list = await jobsRegion();
    expect(list.querySelectorAll('[data-variant="card"]')).toHaveLength(2);
    expect(list.querySelectorAll('[data-variant="row"]')).toHaveLength(0);
  });
});

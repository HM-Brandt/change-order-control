import { configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/react-query';
import { http, HttpResponse, type JsonBodyType } from 'msw';
import { setupServer } from 'msw/node';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Providers } from '@/app/providers';
import { routes } from '@/app/router';
import { changeOrder20, changeOrders } from '@/mocks/fixtures/changeOrders';
import { mockMatchMedia } from '@/test/mockMatchMedia';
import { changeOrderUrl, errorResponse, listHandlers, listUrls } from '@/test/listServer';
import type { ChangeOrderResponseDTO } from '@/types';
import { PRELOAD_TIMEOUT, preloadRoutePages } from '@/test/preloadPages';

// Integration tests of the change order detail page (group 10, spec change-order-detail): the real
// routes in a memory router, the app's Providers with a test QueryClient (no retries) and MSW with
// the real fixtures (D14).

// Whole-app renders: with every suite running in parallel a full flow can pass the default 5 s per
// test and 1 s per findBy, so this file gets more room for both (same as the list page tests).
vi.setConfig({ testTimeout: 20_000 });
configure({ asyncUtilTimeout: 5_000 });

const server = setupServer();

type Hits = { jobs: number; employees: number; order: Record<string, number> };
let hits: Hits;
/** Every path requested under /change-order/ (any id, /all, /job/:id). */
let changeOrderPaths: string[];

server.events.on('request:start', ({ request }) => {
  const path = new URL(request.url).pathname;
  if (path.endsWith('/api/v1/job')) hits.jobs += 1;
  else if (path.endsWith('/api/v1/employee')) hits.employees += 1;
  if (path.includes('/change-order/')) {
    changeOrderPaths.push(path);
    const match = /\/change-order\/(\d+)$/.exec(path);
    if (match) hits.order[match[1]] = (hits.order[match[1]] ?? 0) + 1;
  }
});

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
// The pages are lazy chunks of the router (12.5): load them once, so no findBy waits for the transform.
beforeAll(preloadRoutePages, PRELOAD_TIMEOUT);
beforeEach(() => {
  hits = { jobs: 0, employees: 0, order: {} };
  changeOrderPaths = [];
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

function renderApp(entries: string | string[] = '/change-orders/20') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
  });
  const initialEntries = typeof entries === 'string' ? [entries] : entries;
  const router = createMemoryRouter(routes, {
    initialEntries,
    initialIndex: initialEntries.length - 1,
  });
  const user = userEvent.setup();
  render(
    <Providers queryClient={queryClient}>
      <RouterProvider router={router} />
    </Providers>,
  );
  return { router, queryClient, user };
}

/** Answers `GET /change-order/:id` of that order with `order` instead of the fixture. */
function serveOrder(order: ChangeOrderResponseDTO) {
  server.use(http.get(changeOrderUrl(order.id), () => HttpResponse.json(order as JsonBodyType)));
}

function fixtureOrder(id: number): ChangeOrderResponseDTO {
  const order = changeOrders.find((item) => item.id === id);
  if (!order) throw new Error(`Fixture change order ${id} not found`);
  return order;
}

/**
 * The h1 of the detail once the page is settled. The whole DetailLayout remounts when the costs
 * of group 11 arrive, so this waits for "Loading costs…" to go away and returns the h1 after that.
 */
async function detailHeading(name: string | RegExp = 'Riverside Warehouse') {
  await screen.findByRole('heading', { level: 1, name });
  await waitFor(() =>
    expect(screen.queryByRole('progressbar', { name: 'Loading costs…' })).toBeNull(),
  );
  return screen.getByRole('heading', { level: 1, name });
}

function slot(name: 'back' | 'header' | 'sections' | 'footer'): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-slot="${name}"]`);
}

/** The `<dd>` paired with the `<dt>` `label` (LabeledValue), inside `container`. */
function valueOf(label: string, container: HTMLElement = document.body): HTMLElement {
  const value = within(container).getByText(label, { selector: 'dt' }).nextElementSibling;
  if (!(value instanceof HTMLElement) || value.tagName !== 'DD') {
    throw new Error(`No <dd> after the <dt> "${label}"`);
  }
  return value;
}

const headerValue = (label: string) => {
  const header = slot('header');
  if (!header) throw new Error('No header slot');
  return valueOf(label, header);
};

const tasksRegion = () => screen.getByRole('region', { name: 'Tasks' });
const signaturesRegion = () => screen.getByRole('region', { name: 'Signatures' });

describe('ChangeOrderDetailPage: header, states and "Back to jobs" (10.1)', () => {
  it('spec "Ver encabezado": Change Order 20 shows job 7, manager, dates, order #, status, creator and total', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    renderApp('/change-orders/20');

    expect(await detailHeading()).toBeInTheDocument();
    const header = slot('header');
    expect(header).not.toBeNull();
    expect(within(header as HTMLElement).getByText('Finalized')).toBeInTheDocument();
    expect(headerValue('Job #')).toHaveTextContent(/^2408$/);
    expect(headerValue('Address')).toHaveTextContent(/^742 River Rd, Springfield, IL 62702$/);
    expect(headerValue('Manager')).toHaveTextContent(/^Glen Harper$/);
    expect(headerValue('Order date')).toHaveTextContent(/^06\/04\/2026$/);
    expect(headerValue('Order #')).toHaveTextContent(/^0$/);
    expect(headerValue('Created by')).toHaveTextContent(/^manager@example\.com$/);
    expect(headerValue('Created at')).toHaveTextContent(/^05\/21\/2026 4:42 PM$/);
    // The fixture's amount is 0.
    expect(headerValue('Order total')).toHaveTextContent(/^\$0\.00$/);
    expect(hits.order).toEqual({ 20: 1 });
  });

  it('spec "Etiquetas del detalle": the total of the order shows as $2,782.00', async () => {
    serveOrder({ ...changeOrder20, amount: 2782 });
    renderApp('/change-orders/20');

    await detailHeading();
    expect(headerValue('Order total')).toHaveTextContent(/^\$2,782\.00$/);
  });

  it('spec "ID del reporte en el detalle": the ID 20 is shown with a copy button and no show/hide', async () => {
    renderApp('/change-orders/20');

    await detailHeading();
    const id = headerValue('ID');
    expect(id).toHaveTextContent(/^20$/);
    expect(within(id).getByRole('button', { name: 'Copy ID' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Show ID' })).toBeNull();
    expect(screen.queryByText('Hidden')).toBeNull();
  });

  describe('copy the ID', () => {
    let writeText: ReturnType<typeof vi.fn<(text: string) => Promise<void>>>;

    // After userEvent.setup(), which installs its own clipboard.
    function stubClipboard(impl: (text: string) => Promise<void>) {
      writeText = vi.fn(impl);
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    }

    it('spec "Copiar el ID desde el detalle": copies "20" and shows "ID copied"', async () => {
      const { user } = renderApp('/change-orders/20');
      await detailHeading();
      stubClipboard(() => Promise.resolve());

      await user.click(screen.getByRole('button', { name: 'Copy ID' }));

      expect(writeText).toHaveBeenCalledWith('20');
      expect(await screen.findByText('ID copied')).toBeInTheDocument();
    });

    it('a clipboard failure shows "Couldn\'t copy the ID"', async () => {
      const { user } = renderApp('/change-orders/20');
      await detailHeading();
      stubClipboard(() => Promise.reject(new Error('Denied')));

      await user.click(screen.getByRole('button', { name: 'Copy ID' }));

      expect(await screen.findByText("Couldn't copy the ID")).toBeInTheDocument();
      expect(screen.queryByText('ID copied')).toBeNull();
    });
  });

  it('spec "ID inexistente": a 404 shows "Change Order not found" with a link to the list', async () => {
    renderApp('/change-orders/999999');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Change Order not found');
    expect(alert).toHaveTextContent('Check the link, or go back to the job list.');
    expect(screen.queryByRole('heading', { level: 1, name: 'Riverside Warehouse' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Tasks' })).toBeNull();
    // A real link (it can open in a new tab), not a button.
    expect(screen.getByRole('link', { name: 'Back to jobs' })).toHaveAttribute('href', '/');
    expect(hits.order).toEqual({ 999999: 1 });
  });

  it('the 404 has no "Back to jobs" button and no Retry (a 404 is not retried)', async () => {
    renderApp('/change-orders/999999');

    await screen.findByText('Change Order not found');
    expect(screen.queryByRole('button', { name: 'Back to jobs' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
    expect(screen.getAllByRole('link', { name: 'Back to jobs' })).toHaveLength(1);
  });

  it('opened directly on a 404, "Back to jobs" goes to / with a new entry', async () => {
    const { router, user } = renderApp('/change-orders/999999');
    await screen.findByText('Change Order not found');

    await user.click(screen.getByRole('link', { name: 'Back to jobs' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Change orders by job' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    expect(router.state.location.search).toBe('');
    expect(router.state.historyAction).toBe('PUSH');
  });

  it('reached from the list, "Back to jobs" on a 404 goes back to /?q=2408&job=7', async () => {
    const { router, user } = renderApp(['/?q=2408&job=7', '/change-orders/999999']);
    await screen.findByText('Change Order not found');

    await user.click(screen.getByRole('link', { name: 'Back to jobs' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Change orders by job' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    expect(router.state.location.search).toBe('?q=2408&job=7');
    expect(router.state.historyAction).toBe('POP');
  });

  it.each(['abc', '1e3', '-1', '20abc', '0x14', '9007199254740993'])(
    '/change-orders/%s shows "Change Order not found" without any request to /change-order/',
    async (rawId) => {
      renderApp(`/change-orders/${rawId}`);

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent('Change Order not found');
      expect(screen.getByRole('link', { name: 'Back to jobs' })).toHaveAttribute('href', '/');
      expect(screen.queryByRole('button', { name: 'Back to jobs' })).toBeNull();
      // Wait for the catalogs, so a request for the order would already have started.
      await waitFor(() => expect(hits).toMatchObject({ jobs: 1, employees: 1 }));
      expect(changeOrderPaths).toEqual([]);
      expect(screen.queryByRole('progressbar', { name: 'Loading change order…' })).toBeNull();
    },
  );

  it('a 500 of the order shows the error with Retry and "Back to jobs"; Retry shows the detail', async () => {
    let fail = true;
    server.use(
      http.get(changeOrderUrl(20), () => (fail ? errorResponse(500, 'Order is down') : undefined)),
    );
    const { user } = renderApp('/change-orders/20');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent("Couldn't load this change order.");
    expect(alert).toHaveTextContent('Check your connection, then retry.');
    expect(screen.queryByText('Change Order not found')).toBeNull();
    // The way back to the list is there in the error too.
    expect(screen.getByRole('link', { name: 'Back to jobs' })).toHaveAttribute('href', '/');
    expect(hits.order).toEqual({ 20: 1 });

    fail = false;
    await user.click(within(alert).getByRole('button', { name: 'Retry' }));

    expect(await detailHeading()).toBeInTheDocument();
    expect(screen.queryByText("Couldn't load this change order.")).toBeNull();
    expect(hits).toMatchObject({ jobs: 1, employees: 1, order: { 20: 2 } });
  });

  it.each(['jobs', 'employees'] as const)(
    'a failed %s catalog shows the error with Retry, and Retry asks only that catalog again',
    async (endpoint) => {
      let fail = true;
      server.use(http.get(listUrls[endpoint], () => (fail ? errorResponse(500) : undefined)));
      const { user } = renderApp('/change-orders/20');

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent("Couldn't load this change order.");
      await waitFor(() => expect(hits).toEqual({ jobs: 1, employees: 1, order: { 20: 1 } }));

      fail = false;
      await user.click(within(alert).getByRole('button', { name: 'Retry' }));

      expect(await detailHeading()).toBeInTheDocument();
      expect(hits).toEqual({ jobs: 1, employees: 1, order: { 20: 1 }, [endpoint]: 2 });
    },
  );

  it('shows "Loading change order…" while the order does not answer', async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.get(changeOrderUrl(20), async () => {
        await gate;
        return undefined;
      }),
    );
    renderApp('/change-orders/20');

    expect(
      await screen.findByRole('progressbar', { name: 'Loading change order…' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Loading change order…')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();

    release();

    expect(await detailHeading()).toBeInTheDocument();
    expect(screen.queryByRole('progressbar', { name: 'Loading change order…' })).toBeNull();
  });

  it('keeps loading until the job catalog answers: "Unknown job" never shows for job 7', async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.get(listUrls.jobs, async () => {
        await gate;
        return undefined;
      }),
    );
    renderApp('/change-orders/20');

    await waitFor(() => expect(hits.order).toEqual({ 20: 1 }));
    expect(
      await screen.findByRole('progressbar', { name: 'Loading change order…' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Unknown job')).toBeNull();

    release();

    expect(await detailHeading()).toBeInTheDocument();
    expect(screen.queryByText('Unknown job')).toBeNull();
  });

  it('a manager missing from the catalog shows "Employee #99"', async () => {
    serveOrder({ ...changeOrder20, employeeId: 99 });
    renderApp('/change-orders/20');

    await detailHeading();
    expect(headerValue('Manager')).toHaveTextContent(/^Employee #99$/);
  });

  it('Change Order 7, of job 8 missing from the catalog, is titled "Unknown job" with "#8"', async () => {
    renderApp('/change-orders/7');

    expect(await detailHeading('Unknown job')).toBeInTheDocument();
    expect(headerValue('Job #')).toHaveTextContent(/^#8$/);
    expect(headerValue('Address')).toHaveTextContent(/^—$/);
    expect(headerValue('Manager')).toHaveTextContent(/^Harley Stone$/);
  });

  describe('"Back to jobs"', () => {
    it('opened from /?q=2408&job=7 in the app, goes back to that URL (history back)', async () => {
      const { router, user } = renderApp('/');
      await screen.findByRole('region', { name: 'Jobs with change orders' });
      await user.type(screen.getByLabelText('Search jobs'), '2408');
      await user.click(screen.getByRole('button', { name: /Riverside Warehouse/ }));
      await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(18));
      expect(router.state.location.search).toBe('?q=2408&job=7');
      await user.click(
        screen.getByRole('link', { name: 'Open change order from Glen Harper, 06/04/2026' }),
      );
      await detailHeading();

      const back = screen.getByRole('link', { name: 'Back to jobs' });
      expect(slot('back')).toContainElement(back);
      expect(back).toHaveAttribute('href', '/');
      await user.click(back);

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Change orders by job' }),
      ).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/');
      expect(router.state.location.search).toBe('?q=2408&job=7');
      expect(router.state.historyAction).toBe('POP');
      expect(screen.getByLabelText('Search jobs')).toHaveValue('2408');
      expect(screen.getByRole('button', { name: /Riverside Warehouse/ })).toHaveAttribute(
        'aria-expanded',
        'true',
      );
    });

    it('with the list before it in history, goes back to /?q=2408&job=7', async () => {
      const { router, user } = renderApp(['/?q=2408&job=7', '/change-orders/20']);
      await detailHeading();

      await user.click(screen.getByRole('link', { name: 'Back to jobs' }));

      await waitFor(() => expect(router.state.location.pathname).toBe('/'));
      expect(router.state.location.search).toBe('?q=2408&job=7');
      expect(router.state.historyAction).toBe('POP');
    });

    it('opened directly (one history entry), goes to / with a new entry', async () => {
      const { router, user } = renderApp('/change-orders/20');
      await detailHeading();

      await user.click(screen.getByRole('link', { name: 'Back to jobs' }));

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Change orders by job' }),
      ).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/');
      expect(router.state.location.search).toBe('');
      expect(router.state.historyAction).toBe('PUSH');
    });

    it('from the error state, opened directly, goes to /', async () => {
      server.use(http.get(changeOrderUrl(20), () => errorResponse(500)));
      const { router, user } = renderApp('/change-orders/20');
      await screen.findByText("Couldn't load this change order.");

      await user.click(screen.getByRole('link', { name: 'Back to jobs' }));

      await waitFor(() => expect(router.state.location.pathname).toBe('/'));
      expect(router.state.location.search).toBe('');
    });

    describe('a modified click is left to the browser (new tab or window)', () => {
      /** `defaultPrevented` of each click once React handled it; then stops jsdom's navigation. */
      let prevented: boolean[];
      const recordClick = (event: MouseEvent) => {
        prevented.push(event.defaultPrevented);
        event.preventDefault();
      };

      beforeEach(() => {
        prevented = [];
        window.addEventListener('click', recordClick);
      });
      afterEach(() => {
        window.removeEventListener('click', recordClick);
      });

      it.each([
        ['Ctrl', { ctrlKey: true }],
        ['Cmd', { metaKey: true }],
        ['Shift', { shiftKey: true }],
        ['Alt', { altKey: true }],
        ['middle button', { button: 1 }],
      ] as const)('%s + click does not go back in history', async (_name, init) => {
        const { router } = renderApp(['/?q=2408&job=7', '/change-orders/20']);
        await detailHeading();
        const back = screen.getByRole('link', { name: 'Back to jobs' });

        fireEvent.click(back, init);

        expect(prevented).toEqual([false]);
        expect(router.state.location.pathname).toBe('/change-orders/20');
        expect(
          screen.getByRole('heading', { level: 1, name: 'Riverside Warehouse' }),
        ).toBeInTheDocument();

        // A plain click on the same link does go back.
        fireEvent.click(back);

        expect(prevented).toEqual([false, true]);
        await waitFor(() => expect(router.state.location.pathname).toBe('/'));
        expect(router.state.location.search).toBe('?q=2408&job=7');
      });
    });
  });
});

describe('ChangeOrderDetailPage: tasks and signatures (10.2)', () => {
  it('spec "Tarea con equipo": Change Order 20 shows its 2 tasks; task 19 has foreman 1, labor 2, 35 h, Generator (1) and Backhoe (1)', async () => {
    renderApp('/change-orders/20');
    await detailHeading();

    const tasks = tasksRegion();
    expect(within(tasks).getByRole('heading', { level: 2, name: 'Tasks' })).toBeInTheDocument();
    const cards = within(tasks).getAllByRole('article');
    expect(cards).toHaveLength(2);
    expect(
      within(tasks)
        .getAllByRole('heading', { level: 3 })
        .map((h) => h.textContent),
    ).toEqual(['ffffffffffffffff', 'ffffffffffffffff']);

    // Same order as the order's tasks: 19 first.
    const task19 = cards[0];
    expect(within(task19).getByText('jjjjjjjjjjjjjjjjjjjjj')).toBeInTheDocument();
    expect(valueOf('Foreman', task19)).toHaveTextContent(/^1$/);
    expect(valueOf('Labor', task19)).toHaveTextContent(/^2$/);
    expect(valueOf('Other', task19)).toHaveTextContent(/^0$/);
    expect(valueOf('Total hours', task19)).toHaveTextContent(/^35$/);
    const equipment = within(task19).getByRole('table', { name: 'Equipment' });
    const rows = within(equipment)
      .getAllByRole('row')
      .slice(1)
      .map((row) =>
        within(row)
          .getAllByRole('cell')
          .map((cell) => cell.textContent),
      );
    expect(rows).toEqual([
      ['Generator', '1'],
      ['Backhoe', '1'],
    ]);
    // Task 19's equipment comment.
    expect(within(task19).getByText('fggh')).toBeInTheDocument();
  });

  it('spec "Secciones vacías": no tools, no dumpsters and empty or null comments are omitted, and "null" never shows', async () => {
    renderApp('/change-orders/20');
    await detailHeading();

    expect(screen.queryByRole('table', { name: 'Tools' })).toBeNull();
    expect(screen.queryByRole('table', { name: 'Dumpsters' })).toBeNull();
    // Task 21: null equipment, tool and dumpster comments; '' general comment.
    const task21 = within(tasksRegion()).getAllByRole('article')[1];
    expect(within(task21).getByRole('table', { name: 'Equipment' })).toBeInTheDocument();
    expect(within(task21).queryByText('Comments', { selector: 'dt' })).toBeNull();
    expect(document.body.textContent).not.toMatch(/null/i);
  });

  it('spec "Intento de edición": nothing of the manager is an editable field', async () => {
    renderApp('/change-orders/20');
    await detailHeading();

    // Only the boss's Costs section is editable (group 11 lines, group 17 adjustment): nothing of
    // the manager's report (header, Tasks, Signatures) is an editable field.
    const costs = screen.getByRole('region', { name: 'Costs' });
    const outsideCosts = (elements: Iterable<Element>) =>
      [...elements].filter((element) => !costs.contains(element));
    for (const role of [
      'textbox',
      'spinbutton',
      'combobox',
      'checkbox',
      'radio',
      'switch',
      'slider',
    ]) {
      expect(outsideCosts(screen.queryAllByRole(role)), role).toHaveLength(0);
      expect(within(tasksRegion()).queryAllByRole(role), `Tasks ${role}`).toHaveLength(0);
      expect(within(signaturesRegion()).queryAllByRole(role), `Signatures ${role}`).toHaveLength(0);
    }
    expect(
      outsideCosts(document.querySelectorAll('input, textarea, select, [contenteditable="true"]')),
    ).toHaveLength(0);
  });

  it('has the h2 "Tasks", "Costs" and "Signatures", in that order, and the costs footer (group 11)', async () => {
    renderApp('/change-orders/20');
    await detailHeading();
    // The layout remounts when the costs arrive: query the slots again after that.
    await screen.findAllByRole('button', { name: 'Add line' });

    const sections = slot('sections');
    expect(sections).not.toBeNull();
    expect(
      within(sections as HTMLElement)
        .getAllByRole('heading', { level: 2 })
        .map((h) => h.textContent),
    ).toEqual(['Tasks', 'Costs', 'Signatures']);
    expect(screen.getByRole('region', { name: 'Costs' })).toBeInTheDocument();
    const footer = slot('footer');
    expect(footer).not.toBeNull();
    expect(sections?.nextElementSibling).toBe(footer);
    expect(
      within(footer as HTMLElement).getByRole('button', { name: 'Save costs' }),
    ).toBeInTheDocument();
    // Change Order 20 has no signatures.
    expect(within(signaturesRegion()).getByRole('status')).toHaveTextContent(
      'No signatures on this change order.',
    );
  });

  it('spec "Reporte con firmas": Change Order 6 lists Subcontractor Jordan Lee and Contractor Taylor Reed', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    renderApp('/change-orders/6');
    await detailHeading();

    const signatures = signaturesRegion();
    expect(
      within(signatures).getByRole('heading', { level: 2, name: 'Signatures' }),
    ).toBeInTheDocument();
    const items = within(signatures).getAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual([
      'SubcontractorJordan Lee',
      'ContractorTaylor Reed',
    ]);
  });

  it('spec "Etiquetas del detalle": Change Order 5 shows "Equipment", "Tools" and "Dumpsters" with material, size and quantity', async () => {
    renderApp('/change-orders/5');
    await detailHeading();

    const tasks = tasksRegion();
    expect(within(tasks).getByRole('table', { name: 'Equipment' })).toHaveTextContent('Dingo');
    expect(within(tasks).getByRole('table', { name: 'Tools' })).toHaveTextContent('Shovel');
    const dumpsters = within(tasks).getByRole('table', { name: 'Dumpsters' });
    const [head, row] = within(dumpsters).getAllByRole('row');
    expect(
      within(head)
        .getAllByRole('columnheader')
        .map((c) => c.textContent),
    ).toEqual(['Dumpsters', 'Size', 'Qty']);
    expect(
      within(row)
        .getAllByRole('cell')
        .map((c) => c.textContent),
    ).toEqual(['C&D', '30 yrd', '2']);
    expect(within(tasks).getByText('task 1 comment dumpsters test 1')).toBeInTheDocument();
    expect(signaturesRegion()).toHaveTextContent('Alex Morgan');
  });

  it('spec "Reporte sin tareas": Change Order 17 says "This change order has no tasks." and offers no costs', async () => {
    renderApp('/change-orders/17');
    expect(await detailHeading()).toBeInTheDocument();

    const tasks = tasksRegion();
    expect(within(tasks).getByRole('status')).toHaveTextContent('This change order has no tasks.');
    expect(within(tasks).queryAllByRole('article')).toHaveLength(0);
    expect(screen.queryByRole('region', { name: 'Costs' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Save costs' })).toBeNull();
    // Its only signature has signatureName null: "—", never "null".
    expect(within(signaturesRegion()).getByRole('listitem')).toHaveTextContent('Subcontractor—');
    expect(document.body.textContent).not.toMatch(/null/i);
  });

  it('"This change order has no tasks." also for Change Order 20 with tasks: []', async () => {
    serveOrder({ ...changeOrder20, tasks: [] });
    renderApp('/change-orders/20');
    await detailHeading();

    expect(within(tasksRegion()).getByRole('status')).toHaveTextContent(
      'This change order has no tasks.',
    );
  });
});

describe('ChangeOrderDetailPage: responsive (10.3)', () => {
  it('at 375 px the slots stack in order and the signatures use the card variant', async () => {
    restoreMatchMedia = mockMatchMedia(375);
    renderApp('/change-orders/6');
    await detailHeading();
    // The layout remounts when the costs arrive: query the slots again after that.
    await screen.findByRole('button', { name: 'Add line' });

    const back = slot('back');
    const header = slot('header');
    const sections = slot('sections');
    const footer = slot('footer');
    expect(back).not.toBeNull();
    expect(header).not.toBeNull();
    expect(sections).not.toBeNull();
    expect(footer).not.toBeNull();
    // back → header → sections → footer, as siblings in the layout's column.
    expect(back?.nextElementSibling).toBe(header);
    expect(header?.nextElementSibling).toBe(sections);
    expect(sections?.nextElementSibling).toBe(footer);
    // The 3 sections of the page, in order (the task's cost editor is a region inside Costs).
    const costs = screen.getByRole('region', { name: 'Costs' });
    expect(
      within(sections as HTMLElement)
        .getAllByRole('region')
        .filter((region) => region.parentElement === sections),
    ).toEqual([tasksRegion(), costs, signaturesRegion()]);
    // Inside Costs: the task's cost editor, then the "Order summary" of group 17.
    const costRegions = within(costs).getAllByRole('region');
    expect(costRegions.filter((region) => region.dataset.taskId !== undefined)).toHaveLength(1);
    expect(costRegions).toHaveLength(2);
    expect(costRegions[1]).toBe(within(costs).getByRole('region', { name: 'Order summary' }));

    const signatures = signaturesRegion();
    expect(signatures.querySelectorAll('[data-variant="card"]')).toHaveLength(2);
    expect(signatures.querySelectorAll('[data-variant="row"]')).toHaveLength(0);
    expect(within(tasksRegion()).getAllByRole('article')).toHaveLength(1);
  });

  it('at 1280 px the signatures use the row variant', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    renderApp('/change-orders/6');
    await detailHeading();

    const signatures = signaturesRegion();
    expect(signatures.querySelectorAll('[data-variant="row"]')).toHaveLength(2);
    expect(signatures.querySelectorAll('[data-variant="card"]')).toHaveLength(0);
  });
});

// The orders 5, 6, 7 and 17 used above come straight from the fixture.
it('the fixture orders used here are the expected ones', () => {
  expect(fixtureOrder(6).signatures.map((s) => s.signatureRole)).toEqual([
    'SUBCONTRACTOR',
    'CONTRACTOR',
  ]);
  expect(fixtureOrder(7).jobId).toBe(8);
  expect(fixtureOrder(17).tasks).toEqual([]);
  expect(fixtureOrder(5).tasks[0].dumpsters).toHaveLength(1);
});

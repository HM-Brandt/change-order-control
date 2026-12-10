import { act, configure, render, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { QueryClient } from '@tanstack/react-query';
import { http, HttpResponse, type JsonBodyType } from 'msw';
import { setupServer } from 'msw/node';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Providers } from '@/app/providers';
import { routes } from '@/app/router';
import { endSession, tokenStore } from '@/auth';
import type { CostFormValues } from '@/components/organisms';
import { createCostsStore, type CostsStore } from '@/mocks';
import { changeOrder20, changeOrders } from '@/mocks/fixtures/changeOrders';
import { changeOrder20Costs } from '@/mocks/fixtures/costs';
import { mockMatchMedia } from '@/test/mockMatchMedia';
import { costsUrl, errorResponse, listHandlers, seedCosts } from '@/test/listServer';
import type { ChangeOrderResponseDTO, CostCategory, SaveCostsRequest } from '@/types';
import { PRELOAD_TIMEOUT, preloadRoutePages } from '@/test/preloadPages';
import type { CostDraftValues } from './costSchema';

// Integration tests of the costs capture on the detail page (group 11, spec change-order-costing):
// the real routes in a memory router, the app's Providers with a test QueryClient (no retries) and
// MSW with the real fixtures plus the `/costs` mock over a store that is new in every test (D14).

// Whole-app renders that type full cost lines: with every suite running in parallel they can pass
// the default 5 s per test and 1 s per findBy, so this file gets more room for both.
vi.setConfig({ testTimeout: 30_000 });
configure({ asyncUtilTimeout: 5_000 });

const server = setupServer();

let store: CostsStore;
/** Bodies of every `PUT .../costs`, in order (read when the request starts). */
let putBodies: Promise<unknown>[];
/** `GET /change-order/all` requests (the list's summary). */
let allRequests: number;
/** `GET .../:id/costs` requests per order id. */
let costsGets: Record<string, number>;

server.events.on('request:start', ({ request }) => {
  const path = new URL(request.url).pathname;
  if (request.method === 'PUT' && path.endsWith('/costs')) {
    putBodies.push(request.clone().json());
  }
  if (request.method === 'GET' && path.endsWith('/change-order/all')) allRequests += 1;
  const costs = /\/change-order\/(\d+)\/costs$/.exec(path);
  if (request.method === 'GET' && costs) costsGets[costs[1]] = (costsGets[costs[1]] ?? 0) + 1;
});

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
// The pages are lazy chunks of the router (12.5): load them once, so no findBy waits for the transform.
beforeAll(preloadRoutePages, PRELOAD_TIMEOUT);
beforeEach(() => {
  store = createCostsStore();
  putBodies = [];
  allRequests = 0;
  costsGets = {};
  localStorage.setItem('auth_token', 'test-token');
  server.use(...listHandlers(store));
});
afterEach(() => {
  server.resetHandlers();
  localStorage.clear();
});
afterAll(() => server.close());

let restoreMatchMedia: (() => void) | undefined;
beforeEach(() => {
  restoreMatchMedia = mockMatchMedia(1280);
});
afterEach(() => {
  restoreMatchMedia?.();
  restoreMatchMedia = undefined;
});

/** Simulates another viewport width for this test. */
function useViewport(width: number) {
  restoreMatchMedia?.();
  restoreMatchMedia = mockMatchMedia(width);
}

function renderApp(entries: string | string[] = '/change-orders/20') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
  });
  const initialEntries = typeof entries === 'string' ? [entries] : entries;
  const router = createMemoryRouter(routes, {
    initialEntries,
    initialIndex: initialEntries.length - 1,
  });
  const user = userEvent.setup({ delay: null });
  render(
    <Providers queryClient={queryClient}>
      <RouterProvider router={router} />
    </Providers>,
  );
  return { router, queryClient, user };
}

function fixtureOrder(id: number): ChangeOrderResponseDTO {
  const order = changeOrders.find((item) => item.id === id);
  if (!order) throw new Error(`Fixture change order ${id} not found`);
  return order;
}

const DRAFT_KEY = 'coc:cost-draft:20';

// --- Queries ---------------------------------------------------------------------------------

function slot(name: 'header' | 'sections' | 'footer'): HTMLElement {
  const element = document.querySelector<HTMLElement>(`[data-slot="${name}"]`);
  if (!element) throw new Error(`No ${name} slot`);
  return element;
}

const costsRegion = () => screen.getByRole('region', { name: 'Costs' });

/**
 * Waits until the costs finished loading (the "Costs" section is there without "Loading costs…").
 * The DetailLayout remounts when the costs arrive, so every element is queried after this.
 */
async function costsLoaded() {
  await waitFor(() => {
    expect(screen.getByRole('region', { name: 'Costs' })).toBeInTheDocument();
    expect(screen.queryByRole('progressbar', { name: 'Loading costs…' })).toBeNull();
  });
}

/** The TaskCostEditors of the Costs section (the "Order summary" region has no task id). */
const taskEditors = () =>
  within(costsRegion())
    .getAllByRole('region')
    .filter((region) => region.dataset.taskId !== undefined);

/** The TaskCostEditor of a task of the order (both tasks of Change Order 20 share their name). */
function taskEditor(taskId: number): HTMLElement {
  const editor = taskEditors().find((region) => region.dataset.taskId === String(taskId));
  if (!editor) throw new Error(`No cost editor for task ${taskId}`);
  return editor;
}

const lineOf = (scope: HTMLElement, n: number) =>
  within(scope).getByRole('group', { name: `Line ${n}` });

/** The amount next to a label (TotalRow, CostActionsBar), e.g. "Subtotal" → "$1,722.00". */
function amountNextTo(label: string, scope: HTMLElement): string {
  const element = within(scope).getByText(label);
  return element.parentElement?.textContent?.replace(label, '') ?? '';
}

const subtotalOf = (taskId: number) => amountNextTo('Subtotal', taskEditor(taskId));
/** The live order total of the footer (CostActionsBar). */
const footerTotal = () => amountNextTo('Order total', slot('footer'));

/** The saved `amount` in the header (`<dt>Order total</dt><dd>…</dd>`). */
function headerTotal(): string {
  const dt = within(slot('header')).getByText('Order total', { selector: 'dt' });
  return dt.nextElementSibling?.textContent ?? '';
}

/** The "Order summary" section (CostAdjustmentEditor) of the Costs section. */
const orderSummary = () => within(costsRegion()).getByRole('region', { name: 'Order summary' });

const field = (line: HTMLElement, name: 'Quantity' | 'Hours' | 'Rate' | 'Description') =>
  within(line).getByRole('textbox', { name });
const categoryOf = (line: HTMLElement) => within(line).getByRole('combobox', { name: 'Category' });

const saveButton = () => screen.getByRole('button', { name: 'Save costs' });
const discardButton = () => screen.getByRole('button', { name: 'Discard changes' });

interface LineInput {
  category?: CostCategory;
  description?: string;
  quantity: string;
  hours?: string;
  rate: string;
}

/** Fills an empty line as a user would. */
async function fillLine(user: UserEvent, line: HTMLElement, values: LineInput) {
  if (values.category) await user.selectOptions(categoryOf(line), values.category);
  if (values.description) await user.type(field(line, 'Description'), values.description);
  await user.type(field(line, 'Quantity'), values.quantity);
  if (values.hours) await user.type(field(line, 'Hours'), values.hours);
  await user.type(field(line, 'Rate'), values.rate);
}

/** "Add line" in a task and fills the new line, which is line `n`. */
async function addLine(user: UserEvent, taskId: number, n: number, values: LineInput) {
  await user.click(within(taskEditor(taskId)).getByRole('button', { name: 'Add line' }));
  await fillLine(user, lineOf(taskEditor(taskId), n), values);
}

const foreman1x6x117: LineInput = { category: 'FOREMAN', quantity: '1', hours: '6', rate: '117' };
const labor2x6x85: LineInput = { category: 'LABOR', quantity: '2', hours: '6', rate: '85' };

/** A draft of Change Order 20 with one LABOR 4 × 8 × 85 line in task 19 ($2,720.00). */
const draftValues: CostFormValues = {
  tasks: [
    {
      taskId: 19,
      lines: [
        {
          lineId: null,
          category: 'LABOR',
          description: 'Night crew',
          quantity: '4',
          hours: '8',
          rate: '85',
        },
      ],
    },
    { taskId: 21, lines: [] },
  ],
  adjustmentPercent: '',
  adjustmentLabel: '',
};

/** Stores a draft; `values` may be one saved before group 17 (without the adjustment). */
function storeDraft(values: CostDraftValues = draftValues, savedAt = '2026-11-30T16:12:00') {
  localStorage.setItem(DRAFT_KEY, JSON.stringify({ savedAt, values }));
}

// --- 11.1 --------------------------------------------------------------------------------------

describe('costs: load the form (11.1)', () => {
  it('shows "Loading costs…" in the Costs section while /costs does not answer', async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.get(costsUrl(20), async () => {
        await gate;
        return undefined;
      }),
    );
    renderApp();

    expect(
      await within(await screen.findByRole('region', { name: 'Costs' })).findByRole('progressbar', {
        name: 'Loading costs…',
      }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save costs' })).toBeNull();

    release();
    await costsLoaded();
    expect(saveButton()).toBeInTheDocument();
  });

  it('spec "Reporte sin costos": Change Order 20 without saved costs shows both tasks empty, ready to add lines', async () => {
    renderApp();
    await costsLoaded();

    for (const taskId of [19, 21]) {
      const editor = taskEditor(taskId);
      expect(
        within(editor).getByText(
          'No cost lines yet. Add one for each crew member, machine or dumpster.',
        ),
      ).toBeInTheDocument();
      expect(within(editor).getByRole('button', { name: 'Add line' })).toBeInTheDocument();
      expect(within(editor).queryAllByRole('group')).toEqual([]);
      expect(subtotalOf(taskId)).toBe('$0.00');
    }
    // One editor per task of the order, in its order, then the order summary (17.3).
    expect(taskEditors().map((region) => region.dataset.taskId)).toEqual(['19', '21']);
    const regions = within(costsRegion()).getAllByRole('region');
    expect(regions).toHaveLength(3);
    expect(regions[2]).toBe(orderSummary());
    // Without an adjustment: no adjustment row and the order total equals the subtotal.
    expect(amountNextTo('Subtotal', orderSummary())).toBe('$0.00');
    expect(amountNextTo('Order total', orderSummary())).toBe('$0.00');
    expect(footerTotal()).toBe('$0.00');
    expect(saveButton()).toBeDisabled();
  });

  it('spec "Reporte ya costeado" / "Orden con dos tareas": the saved lines of Change Order 20 show with $2,022.00, $760.00 and $2,782.00', async () => {
    seedCosts(store, changeOrder20, changeOrder20Costs);
    renderApp();
    await costsLoaded();

    const task19 = taskEditor(19);
    expect(within(task19).getAllByRole('group')).toHaveLength(3);
    const foreman = lineOf(task19, 1);
    expect(categoryOf(foreman)).toHaveValue('FOREMAN');
    expect(field(foreman, 'Quantity')).toHaveValue('1');
    expect(field(foreman, 'Hours')).toHaveValue('6');
    expect(field(foreman, 'Rate')).toHaveValue('117.00');
    expect(within(foreman).getByText('$702.00')).toBeInTheDocument();
    expect(within(lineOf(task19, 2)).getByText('$1,020.00')).toBeInTheDocument();
    const backhoe = lineOf(task19, 3);
    expect(categoryOf(backhoe)).toHaveValue('EQUIPMENT');
    expect(field(backhoe, 'Description')).toHaveValue('Backhoe');
    expect(field(backhoe, 'Hours')).toHaveValue('');
    expect(within(backhoe).getByText('$300.00')).toBeInTheDocument();

    const task21 = taskEditor(21);
    expect(within(task21).getAllByRole('group')).toHaveLength(2);
    expect(within(lineOf(task21, 1)).getByText('$468.00')).toBeInTheDocument();
    expect(within(lineOf(task21, 2)).getByText('$292.00')).toBeInTheDocument();

    expect(subtotalOf(19)).toBe('$2,022.00');
    expect(subtotalOf(21)).toBe('$760.00');
    expect(footerTotal()).toBe('$2,782.00');
    // Loaded = nothing to save.
    expect(saveButton()).toBeDisabled();
    expect(screen.queryByText('Unsaved changes')).toBeNull();
  });

  it('a 404 of /costs shows "Costs are not available yet", without Retry and without the footer', async () => {
    server.use(http.get(costsUrl(20), () => errorResponse(404, 'Not found')));
    renderApp();

    const costs = await screen.findByRole('region', { name: 'Costs' });
    expect(await within(costs).findByText('Costs are not available yet')).toBeInTheDocument();
    expect(within(costs).queryByRole('button', { name: 'Retry' })).toBeNull();
    expect(document.querySelector('[data-slot="footer"]')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Save costs' })).toBeNull();
    // The rest of the detail is still there.
    expect(screen.getByRole('region', { name: 'Tasks' })).toBeInTheDocument();
  });

  it('a 500 of /costs shows "Couldn\'t load the costs." with Retry; Retry loads them', async () => {
    let fail = true;
    server.use(http.get(costsUrl(20), () => (fail ? errorResponse(500) : undefined)));
    seedCosts(store, changeOrder20, changeOrder20Costs);
    const { user } = renderApp();

    const costs = await screen.findByRole('region', { name: 'Costs' });
    expect(await within(costs).findByText("Couldn't load the costs.")).toBeInTheDocument();
    expect(within(costs).getByText('Check your connection, then retry.')).toBeInTheDocument();
    expect(document.querySelector('[data-slot="footer"]')).toBeNull();

    fail = false;
    await user.click(within(costs).getByRole('button', { name: 'Retry' }));

    await costsLoaded();
    expect(footerTotal()).toBe('$2,782.00');
  });

  it('an order without tasks (Change Order 17) asks nothing to /costs', async () => {
    renderApp('/change-orders/17');

    await screen.findByText('This change order has no tasks.');
    expect(screen.queryByRole('region', { name: 'Costs' })).toBeNull();
    expect(document.querySelector('[data-slot="footer"]')).toBeNull();
    expect(costsGets).toEqual({});
  });

  it('Change Order 20 asks /costs once', async () => {
    renderApp();
    await costsLoaded();

    expect(costsGets).toEqual({ 20: 1 });
  });
});

// --- 11.2 --------------------------------------------------------------------------------------

describe('costs: one editor per task and the live order total (11.2)', () => {
  it('spec "Agregar una línea" / "Línea con horas" / "Línea con varias personas": 1×6×117 and 2×6×85 in task 19 show $702.00, $1,020.00, subtotal and total $1,722.00; task 21 stays empty', async () => {
    const { user } = renderApp();
    await costsLoaded();

    await addLine(user, 19, 1, foreman1x6x117);
    await addLine(user, 19, 2, labor2x6x85);

    const task19 = taskEditor(19);
    expect(within(lineOf(task19, 1)).getByText('$702.00')).toBeInTheDocument();
    expect(within(lineOf(task19, 2)).getByText('$1,020.00')).toBeInTheDocument();
    expect(subtotalOf(19)).toBe('$1,722.00');
    expect(footerTotal()).toBe('$1,722.00');

    const task21 = taskEditor(21);
    expect(within(task21).queryAllByRole('group')).toEqual([]);
    expect(
      within(task21).getByText(
        'No cost lines yet. Add one for each crew member, machine or dumpster.',
      ),
    ).toBeInTheDocument();
    expect(subtotalOf(21)).toBe('$0.00');

    // Changes to save.
    expect(within(slot('footer')).getByText('Unsaved changes')).toBeInTheDocument();
    expect(saveButton()).toBeEnabled();
    expect(discardButton()).toBeEnabled();
    // The header keeps the saved amount; the live total is in the footer.
    expect(headerTotal()).toBe('$0.00');
  });

  it('spec "Eliminar una línea": removing the $702.00 line of task 19 recalculates $1,320.00 and $2,080.00', async () => {
    seedCosts(store, changeOrder20, changeOrder20Costs);
    const { user } = renderApp();
    await costsLoaded();

    await user.click(
      within(lineOf(taskEditor(19), 1)).getByRole('button', { name: 'Remove line' }),
    );

    expect(within(taskEditor(19)).getAllByRole('group')).toHaveLength(2);
    expect(subtotalOf(19)).toBe('$1,320.00');
    expect(subtotalOf(21)).toBe('$760.00');
    expect(footerTotal()).toBe('$2,080.00');
    expect(saveButton()).toBeEnabled();
  });

  it('spec "Línea sin horas" and "Precisión decimal" in the page: $300.00 and $149.99 add up to $449.99', async () => {
    const { user } = renderApp();
    await costsLoaded();

    await addLine(user, 21, 1, {
      category: 'DUMPSTER',
      description: '1/2 load',
      quantity: '1',
      rate: '300.00',
    });
    await addLine(user, 21, 2, { category: 'LABOR', quantity: '3', hours: '1.5', rate: '33.33' });

    expect(within(lineOf(taskEditor(21), 1)).getByText('$300.00')).toBeInTheDocument();
    expect(within(lineOf(taskEditor(21), 2)).getByText('$149.99')).toBeInTheDocument();
    expect(subtotalOf(21)).toBe('$449.99');
    expect(footerTotal()).toBe('$449.99');
  });

  it('spec "Selección de categoría": the category offers only the seven categories', async () => {
    const { user } = renderApp();
    await costsLoaded();
    await user.click(within(taskEditor(19)).getByRole('button', { name: 'Add line' }));

    const options = within(categoryOf(lineOf(taskEditor(19), 1))).getAllByRole('option');
    const enabled = options.filter((option) => !(option as HTMLOptionElement).disabled);
    expect(enabled.map((option) => option.textContent)).toEqual([
      'Foreman',
      'Labor',
      'Equipment',
      'Tool',
      'Dumpster',
      'Material',
      'Other',
    ]);
  });
});

// --- 11.3 --------------------------------------------------------------------------------------

describe('costs: read only unless FINALIZED (11.3)', () => {
  it('spec "Reporte en borrador": Change Order 9 (DRAFT) shows the notice and no controls to add, edit or remove', async () => {
    const order9 = fixtureOrder(9);
    expect(order9.orderStatus).toBe('DRAFT');
    // Saved lines, so there would be something to edit or remove.
    seedCosts(store, order9, {
      changeOrderId: 9,
      subtotal: 702,
      adjustmentPercent: 0,
      adjustmentLabel: null,
      adjustmentAmount: 0,
      amount: 702,
      tasks: [
        {
          taskId: order9.tasks[0].id,
          subtotal: 702,
          lines: [
            {
              id: 1,
              category: 'FOREMAN',
              description: null,
              quantity: 1,
              hours: 6,
              rate: 117,
              total: 702,
            },
          ],
        },
      ],
    });
    renderApp('/change-orders/9');
    await screen.findByRole('heading', { level: 1, name: 'Riverside Warehouse' });
    await costsLoaded();

    const costs = costsRegion();
    const notice = within(costs).getByRole('status');
    expect(notice).toHaveTextContent('Read only');
    expect(notice).toHaveTextContent('Costs can only be entered on finalized change orders.');

    // The line shows as text, with its total.
    const line = lineOf(costs, 1);
    expect(within(line).getByText('Foreman')).toBeInTheDocument();
    expect(within(line).getByText('$702.00')).toBeInTheDocument();
    expect(subtotalOf(order9.tasks[0].id)).toBe('$702.00');
    expect(footerTotal()).toBe('$702.00');

    // Nothing to add, edit or remove, and nothing to save or discard.
    expect(screen.queryByRole('button', { name: 'Add line' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Remove line' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Save costs' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Discard changes' })).toBeNull();
    expect(within(costs).queryAllByRole('textbox')).toEqual([]);
    expect(within(costs).queryAllByRole('combobox')).toEqual([]);
    expect(costs.querySelectorAll('input, textarea, select')).toHaveLength(0);
  });

  it('a DRAFT order without lines says "No cost lines." and has no "Add line"', async () => {
    renderApp('/change-orders/9');
    await costsLoaded();

    expect(within(costsRegion()).getByText('No cost lines.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add line' })).toBeNull();
    expect(footerTotal()).toBe('$0.00');
  });

  it('a DRAFT order neither offers nor removes a stored draft', async () => {
    const order9Draft = JSON.stringify({
      savedAt: '2026-11-30T16:12:00',
      values: {
        tasks: [{ taskId: fixtureOrder(9).tasks[0].id, lines: draftValues.tasks[0].lines }],
      },
    });
    localStorage.setItem('coc:cost-draft:9', order9Draft);
    renderApp('/change-orders/9');
    await costsLoaded();

    expect(screen.queryByText('Unsaved draft found')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Restore draft' })).toBeNull();
    expect(localStorage.getItem('coc:cost-draft:9')).toBe(order9Draft);
  });
});

// --- 11.4 --------------------------------------------------------------------------------------

describe('costs: save (11.4)', () => {
  it('spec "Sin cambios": Save and Discard are disabled until something changes, and again when the change is undone', async () => {
    seedCosts(store, changeOrder20, changeOrder20Costs);
    const { user } = renderApp();
    await costsLoaded();

    expect(saveButton()).toBeDisabled();
    expect(discardButton()).toBeDisabled();

    const quantity = field(lineOf(taskEditor(19), 1), 'Quantity');
    await user.clear(quantity);
    await user.type(quantity, '2');
    expect(saveButton()).toBeEnabled();
    expect(footerTotal()).toBe('$3,484.00');

    // Typing the saved value back leaves nothing to save.
    await user.clear(quantity);
    await user.type(quantity, '1');
    expect(saveButton()).toBeDisabled();
    expect(discardButton()).toBeDisabled();
    expect(putBodies).toHaveLength(0);
  });

  it('spec "Cantidad inválida" / "Mensaje de validación": quantity 0 sends nothing and marks the field with "Quantity must be greater than 0"', async () => {
    const { user } = renderApp();
    await costsLoaded();
    await addLine(user, 19, 1, { ...foreman1x6x117, quantity: '0' });

    await user.click(saveButton());

    const quantity = field(lineOf(taskEditor(19), 1), 'Quantity');
    await waitFor(() => expect(quantity).toHaveAttribute('aria-invalid', 'true'));
    expect(quantity).toHaveAccessibleDescription('Quantity must be greater than 0');
    expect(
      within(lineOf(taskEditor(19), 1)).getByText('Quantity must be greater than 0'),
    ).toBeInTheDocument();
    // The first invalid field takes the focus.
    expect(quantity).toHaveFocus();
    expect(putBodies).toHaveLength(0);
    expect(screen.queryByText('Costs saved')).toBeNull();

    // Fixing it clears the message while typing.
    await user.clear(quantity);
    await user.type(quantity, '1');
    await waitFor(() => expect(quantity).not.toHaveAttribute('aria-invalid', 'true'));
    expect(screen.queryByText('Quantity must be greater than 0')).toBeNull();
  });

  it('spec "OTHER sin descripción": OTHER without a description blocks the save with "Description is required for Other"', async () => {
    const { user } = renderApp();
    await costsLoaded();
    await addLine(user, 21, 1, { category: 'OTHER', quantity: '1', rate: '50' });

    await user.click(saveButton());

    const description = field(lineOf(taskEditor(21), 1), 'Description');
    await waitFor(() => expect(description).toHaveAttribute('aria-invalid', 'true'));
    expect(description).toHaveAccessibleDescription('Description is required for Other');
    expect(putBodies).toHaveLength(0);
  });

  it('marks every invalid field of every task, each with its message, and sends nothing', async () => {
    const { user } = renderApp();
    await costsLoaded();
    // Task 19: no category, hours 0, rate with 3 decimals. Task 21: valid.
    await addLine(user, 19, 1, { quantity: '1', hours: '0', rate: '1.234' });
    await addLine(user, 21, 1, foreman1x6x117);

    await user.click(saveButton());

    const line = lineOf(taskEditor(19), 1);
    await waitFor(() => expect(categoryOf(line)).toHaveAttribute('aria-invalid', 'true'));
    // "Select a category" is also the placeholder option: check the field's own message.
    expect(categoryOf(line)).toHaveAccessibleDescription('Select a category');
    expect(field(line, 'Hours')).toHaveAccessibleDescription('Hours must be greater than 0');
    expect(field(line, 'Rate')).toHaveAccessibleDescription('Rate can have at most 2 decimals');
    expect(field(line, 'Quantity')).not.toHaveAttribute('aria-invalid', 'true');
    const valid = lineOf(taskEditor(21), 1);
    for (const name of ['Quantity', 'Hours', 'Rate', 'Description'] as const) {
      expect(field(valid, name)).not.toHaveAttribute('aria-invalid', 'true');
    }
    expect(putBodies).toHaveLength(0);
  });

  it('spec "Guardado exitoso": one PUT with every task, "Costs saved", the server\'s values and totals, Save disabled and the list updated', async () => {
    const { router, user } = renderApp('/');
    await screen.findByRole('region', { name: 'Jobs with change orders' });
    expect(screen.getByText('15 pending costs')).toBeInTheDocument();
    expect(allRequests).toBe(1);

    await act(async () => {
      await router.navigate('/change-orders/20');
    });
    await costsLoaded();
    await addLine(user, 19, 1, { ...foreman1x6x117, description: '  Night shift  ' });
    await addLine(user, 19, 2, { category: 'DUMPSTER', quantity: '1', rate: '300' });

    await user.click(saveButton());

    expect(await screen.findByText('Costs saved')).toBeInTheDocument();
    // A single PUT with both tasks (21 without lines) and no totals.
    expect(putBodies).toHaveLength(1);
    expect(await putBodies[0]).toEqual({
      adjustmentPercent: 0,
      adjustmentLabel: null,
      tasks: [
        {
          taskId: 19,
          lines: [
            {
              id: null,
              category: 'FOREMAN',
              description: 'Night shift',
              quantity: 1,
              hours: 6,
              rate: 117,
            },
            {
              id: null,
              category: 'DUMPSTER',
              description: null,
              quantity: 1,
              hours: null,
              rate: 300,
            },
          ],
        },
        { taskId: 21, lines: [] },
      ],
    } satisfies SaveCostsRequest);

    // The form shows what the server returned ("117" comes back as "117.00") and is clean.
    const foreman = lineOf(taskEditor(19), 1);
    expect(field(foreman, 'Rate')).toHaveValue('117.00');
    expect(field(foreman, 'Description')).toHaveValue('Night shift');
    expect(field(lineOf(taskEditor(19), 2), 'Rate')).toHaveValue('300.00');
    expect(subtotalOf(19)).toBe('$1,002.00');
    expect(footerTotal()).toBe('$1,002.00');
    expect(saveButton()).toBeDisabled();
    expect(screen.queryByText('Unsaved changes')).toBeNull();
    // ['co', 20] is refreshed: the header shows the saved amount.
    await waitFor(() => expect(headerTotal()).toBe('$1,002.00'));

    // Clean form: "Back to jobs" asks nothing, and the list asks /all again with one pending less.
    await user.click(screen.getByRole('link', { name: 'Back to jobs' }));
    expect(screen.queryByRole('dialog', { name: 'Leave without saving?' })).toBeNull();
    await screen.findByRole('region', { name: 'Jobs with change orders' });
    expect(await screen.findByText('14 pending costs')).toBeInTheDocument();
    expect(allRequests).toBe(2);
  });

  it("after the save the form holds the server's response, not what was typed (the PUT answers other lines)", async () => {
    // A server that answers the D7 example whatever it receives.
    server.use(http.put(costsUrl(20), () => HttpResponse.json(changeOrder20Costs as JsonBodyType)));
    const { user } = renderApp();
    await costsLoaded();
    await addLine(user, 19, 1, foreman1x6x117);

    await user.click(saveButton());

    expect(await screen.findByText('Costs saved')).toBeInTheDocument();
    expect(within(taskEditor(19)).getAllByRole('group')).toHaveLength(3);
    expect(within(taskEditor(21)).getAllByRole('group')).toHaveLength(2);
    expect(subtotalOf(19)).toBe('$2,022.00');
    expect(subtotalOf(21)).toBe('$760.00');
    expect(footerTotal()).toBe('$2,782.00');
    expect(saveButton()).toBeDisabled();
  });

  it('saving again sends the ids the server gave the lines', async () => {
    const { user } = renderApp();
    await costsLoaded();
    await addLine(user, 19, 1, foreman1x6x117);
    await user.click(saveButton());
    await screen.findByText('Costs saved');

    const quantity = field(lineOf(taskEditor(19), 1), 'Quantity');
    await user.clear(quantity);
    await user.type(quantity, '2');
    await user.click(saveButton());

    await waitFor(() => expect(putBodies).toHaveLength(2));
    const second = (await putBodies[1]) as SaveCostsRequest;
    expect(second.tasks[0].lines).toEqual([
      // The mock store numbers new lines from 1.
      { id: 1, category: 'FOREMAN', description: null, quantity: 2, hours: 6, rate: 117 },
    ]);
    await waitFor(() => expect(footerTotal()).toBe('$1,404.00'));
  });

  it.each([
    [409, "This change order is no longer finalized, so its costs can't be saved."],
    [500, "Couldn't save the costs. Your changes are kept; try again."],
    [400, 'The server rejected some costs. Check them and try again.'],
  ])('spec "Error al guardar": a %i shows "%s" and keeps every edit', async (status, message) => {
    server.use(http.put(costsUrl(20), () => errorResponse(status, 'Rejected')));
    const { user } = renderApp();
    await costsLoaded();
    await addLine(user, 19, 1, foreman1x6x117);
    await addLine(user, 21, 1, labor2x6x85);

    await user.click(saveButton());

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(message);
    expect(within(alert).getByRole('button', { name: 'Close' })).toBeInTheDocument();
    expect(putBodies).toHaveLength(1);
    expect(screen.queryByText('Costs saved')).toBeNull();

    // The edits are still there, unsaved, ready to retry.
    const foreman = lineOf(taskEditor(19), 1);
    expect(categoryOf(foreman)).toHaveValue('FOREMAN');
    expect(field(foreman, 'Quantity')).toHaveValue('1');
    expect(field(foreman, 'Hours')).toHaveValue('6');
    expect(field(foreman, 'Rate')).toHaveValue('117');
    expect(field(lineOf(taskEditor(21), 1), 'Quantity')).toHaveValue('2');
    expect(subtotalOf(19)).toBe('$702.00');
    expect(subtotalOf(21)).toBe('$1,020.00');
    expect(footerTotal()).toBe('$1,722.00');
    expect(within(slot('footer')).getByText('Unsaved changes')).toBeInTheDocument();
    expect(saveButton()).toBeEnabled();
    expect(headerTotal()).toBe('$0.00');
  });

  it('after a 500 a retry that succeeds saves the kept edits', async () => {
    let fail = true;
    server.use(http.put(costsUrl(20), () => (fail ? errorResponse(500) : undefined)));
    const { user } = renderApp();
    await costsLoaded();
    await addLine(user, 19, 1, foreman1x6x117);

    await user.click(saveButton());
    await screen.findByText("Couldn't save the costs. Your changes are kept; try again.");

    fail = false;
    await user.click(saveButton());

    expect(await screen.findByText('Costs saved')).toBeInTheDocument();
    expect(putBodies).toHaveLength(2);
    expect(await putBodies[1]).toEqual(await putBodies[0]);
    expect(saveButton()).toBeDisabled();
  });
});

// --- 11.5 --------------------------------------------------------------------------------------

describe('costs: leaving with unsaved changes (11.5)', () => {
  it('spec "Volver a la lista con cambios": "Back to jobs" asks; "Keep editing" stays and "Leave without saving" goes to the list', async () => {
    const { router, user } = renderApp(['/?q=2408&job=7', '/change-orders/20']);
    await costsLoaded();
    await addLine(user, 19, 1, foreman1x6x117);

    await user.click(screen.getByRole('link', { name: 'Back to jobs' }));

    const dialog = await screen.findByRole('dialog', { name: 'Leave without saving?' });
    expect(dialog).toHaveTextContent(
      'You have unsaved cost changes on this change order. If you leave now they will be lost.',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Keep editing' }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Leave without saving?' })).toBeNull(),
    );
    expect(router.state.location.pathname).toBe('/change-orders/20');
    expect(field(lineOf(taskEditor(19), 1), 'Rate')).toHaveValue('117');
    expect(saveButton()).toBeEnabled();

    await user.click(screen.getByRole('link', { name: 'Back to jobs' }));
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Leave without saving?' })).getByRole(
        'button',
        { name: 'Leave without saving' },
      ),
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Change orders by job' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    expect(router.state.location.search).toBe('?q=2408&job=7');
  });

  it('Escape in the dialog keeps editing', async () => {
    const { router, user } = renderApp();
    await costsLoaded();
    await addLine(user, 19, 1, foreman1x6x117);

    await user.click(screen.getByRole('link', { name: 'Back to jobs' }));
    await screen.findByRole('dialog', { name: 'Leave without saving?' });
    await user.keyboard('{Escape}');

    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Leave without saving?' })).toBeNull(),
    );
    expect(router.state.location.pathname).toBe('/change-orders/20');
    expect(saveButton()).toBeEnabled();
  });

  it("the browser's back button with changes also asks", async () => {
    const { router, user } = renderApp(['/', '/change-orders/20']);
    await costsLoaded();
    await addLine(user, 19, 1, foreman1x6x117);

    await act(async () => {
      await router.navigate(-1);
    });

    expect(
      await screen.findByRole('dialog', { name: 'Leave without saving?' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/change-orders/20');
  });

  it('without changes "Back to jobs" goes to the list without asking', async () => {
    seedCosts(store, changeOrder20, changeOrder20Costs);
    const { router, user } = renderApp();
    await costsLoaded();

    await user.click(screen.getByRole('link', { name: 'Back to jobs' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Change orders by job' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Leave without saving?' })).toBeNull();
    expect(router.state.location.pathname).toBe('/');
  });

  it('spec "Descartar cambios": "Discard changes" goes back to the saved values', async () => {
    seedCosts(store, changeOrder20, changeOrder20Costs);
    const { user } = renderApp();
    await costsLoaded();

    // Edit a line, remove another and add a new one.
    const quantity = field(lineOf(taskEditor(19), 1), 'Quantity');
    await user.clear(quantity);
    await user.type(quantity, '5');
    await user.click(
      within(lineOf(taskEditor(21), 2)).getByRole('button', { name: 'Remove line' }),
    );
    await addLine(user, 21, 2, labor2x6x85);
    expect(footerTotal()).toBe('$6,318.00');

    await user.click(discardButton());

    expect(await screen.findByText('Changes discarded')).toBeInTheDocument();
    expect(field(lineOf(taskEditor(19), 1), 'Quantity')).toHaveValue('1');
    expect(within(taskEditor(19)).getAllByRole('group')).toHaveLength(3);
    const task21 = taskEditor(21);
    expect(within(task21).getAllByRole('group')).toHaveLength(2);
    expect(categoryOf(lineOf(task21, 2))).toHaveValue('EQUIPMENT');
    expect(field(lineOf(task21, 2), 'Description')).toHaveValue('Generator');
    expect(subtotalOf(19)).toBe('$2,022.00');
    expect(subtotalOf(21)).toBe('$760.00');
    expect(footerTotal()).toBe('$2,782.00');
    expect(saveButton()).toBeDisabled();
    expect(discardButton()).toBeDisabled();
    expect(putBodies).toHaveLength(0);
  });

  it('with changes a beforeunload listener calls preventDefault; without changes it does not', async () => {
    const { user } = renderApp();
    await costsLoaded();

    const before = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(before);
    expect(before.defaultPrevented).toBe(false);

    await addLine(user, 19, 1, foreman1x6x117);
    const dirty = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(dirty);
    expect(dirty.defaultPrevented).toBe(true);

    await user.click(discardButton());
    await waitFor(() => expect(saveButton()).toBeDisabled());
    const discarded = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(discarded);
    expect(discarded.defaultPrevented).toBe(false);
  });
});

// --- 11.6 --------------------------------------------------------------------------------------

describe('costs: local drafts when the session ends (11.6)', () => {
  it('spec "Sesión expirada con cambios": endSession with changes leaves coc:cost-draft:20, and reopening Change Order 20 offers to restore it', async () => {
    const { user } = renderApp();
    await costsLoaded();
    await addLine(user, 19, 1, foreman1x6x117);

    act(() => endSession('refresh-failed'));

    const stored = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null') as {
      savedAt: string;
      values: CostFormValues;
    } | null;
    expect(stored).not.toBeNull();
    expect(Number.isNaN(Date.parse(stored?.savedAt ?? ''))).toBe(false);
    expect(stored?.values).toEqual({
      tasks: [
        {
          taskId: 19,
          lines: [
            {
              lineId: null,
              category: 'FOREMAN',
              description: '',
              quantity: '1',
              hours: '6',
              rate: '117',
            },
          ],
        },
        { taskId: 21, lines: [] },
      ],
      adjustmentPercent: '',
      adjustmentLabel: '',
    } satisfies CostFormValues);
    expect(localStorage.getItem('auth_token')).toBeNull();

    // Signing in again (the login app writes a new token) reopens Change Order 20.
    act(() => tokenStore.setTokens({ token: 'new-token' }));
    await costsLoaded();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Unsaved draft found');
    expect(within(alert).getByRole('button', { name: 'Restore draft' })).toBeInTheDocument();
    expect(within(alert).getByRole('button', { name: 'Discard' })).toBeInTheDocument();
    // The form shows the saved costs (none) until the draft is restored.
    expect(within(taskEditor(19)).queryAllByRole('group')).toEqual([]);
  });

  it('endSession without changes leaves no draft', async () => {
    renderApp();
    await costsLoaded();

    act(() => endSession('refresh-failed'));

    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
  });

  it('spec "Restaurar borrador": the alert says when it was saved; "Restore draft" shows its lines as unsaved changes and keeps the draft', async () => {
    storeDraft();
    const { user } = renderApp();
    await costsLoaded();

    const alert = screen.getByRole('alert');
    expect(slot('header')).toContainElement(alert);
    expect(alert).toHaveTextContent('Unsaved draft found');
    expect(alert).toHaveTextContent('Saved 11/30/2026 4:12 PM when your session ended.');
    expect(saveButton()).toBeDisabled();

    await user.click(within(alert).getByRole('button', { name: 'Restore draft' }));

    expect(await screen.findByText('Draft restored. Review and save.')).toBeInTheDocument();
    expect(screen.queryByText('Unsaved draft found')).toBeNull();
    const line = lineOf(taskEditor(19), 1);
    expect(categoryOf(line)).toHaveValue('LABOR');
    expect(field(line, 'Description')).toHaveValue('Night crew');
    expect(field(line, 'Quantity')).toHaveValue('4');
    expect(field(line, 'Hours')).toHaveValue('8');
    expect(field(line, 'Rate')).toHaveValue('85');
    expect(subtotalOf(19)).toBe('$2,720.00');
    expect(footerTotal()).toBe('$2,720.00');
    expect(within(slot('footer')).getByText('Unsaved changes')).toBeInTheDocument();
    expect(saveButton()).toBeEnabled();
    // The draft stays until the costs are saved or discarded.
    expect(localStorage.getItem(DRAFT_KEY)).not.toBeNull();
  });

  it('a restored draft is removed after saving', async () => {
    storeDraft();
    const { user } = renderApp();
    await costsLoaded();
    await user.click(screen.getByRole('button', { name: 'Restore draft' }));

    await user.click(saveButton());

    expect(await screen.findByText('Costs saved')).toBeInTheDocument();
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
    expect(await putBodies[0]).toEqual({
      adjustmentPercent: 0,
      adjustmentLabel: null,
      tasks: [
        {
          taskId: 19,
          lines: [
            {
              id: null,
              category: 'LABOR',
              description: 'Night crew',
              quantity: 4,
              hours: 8,
              rate: 85,
            },
          ],
        },
        { taskId: 21, lines: [] },
      ],
    });
  });

  it('a restored draft is removed by "Discard changes", which goes back to the saved costs', async () => {
    seedCosts(store, changeOrder20, changeOrder20Costs);
    storeDraft();
    const { user } = renderApp();
    await costsLoaded();
    await user.click(screen.getByRole('button', { name: 'Restore draft' }));
    expect(within(taskEditor(19)).getAllByRole('group')).toHaveLength(1);

    await user.click(discardButton());

    expect(await screen.findByText('Changes discarded')).toBeInTheDocument();
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
    expect(within(taskEditor(19)).getAllByRole('group')).toHaveLength(3);
    expect(footerTotal()).toBe('$2,782.00');
    expect(saveButton()).toBeDisabled();
  });

  it('a restored draft is removed when leaving with "Leave without saving"', async () => {
    storeDraft();
    const { user } = renderApp();
    await costsLoaded();
    await user.click(screen.getByRole('button', { name: 'Restore draft' }));

    await user.click(screen.getByRole('link', { name: 'Back to jobs' }));
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Leave without saving?' })).getByRole(
        'button',
        { name: 'Leave without saving' },
      ),
    );

    await screen.findByRole('heading', { level: 1, name: 'Change orders by job' });
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
  });

  it('"Discard" in the alert removes the draft and leaves the saved costs as they are', async () => {
    seedCosts(store, changeOrder20, changeOrder20Costs);
    storeDraft();
    const { user } = renderApp();
    await costsLoaded();

    await user.click(within(screen.getByRole('alert')).getByRole('button', { name: 'Discard' }));

    expect(await screen.findByText('Draft discarded')).toBeInTheDocument();
    expect(screen.queryByText('Unsaved draft found')).toBeNull();
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
    expect(within(taskEditor(19)).getAllByRole('group')).toHaveLength(3);
    expect(footerTotal()).toBe('$2,782.00');
    expect(saveButton()).toBeDisabled();
  });

  it("restoring a draft of task 19 keeps task 21's saved lines", async () => {
    seedCosts(store, changeOrder20, changeOrder20Costs);
    // An older draft that only has task 19 (and a task the order no longer has).
    storeDraft({
      tasks: [draftValues.tasks[0], { taskId: 999, lines: draftValues.tasks[0].lines }],
    });
    const { user } = renderApp();
    await costsLoaded();

    await user.click(screen.getByRole('button', { name: 'Restore draft' }));

    expect(within(taskEditor(19)).getAllByRole('group')).toHaveLength(1);
    expect(subtotalOf(19)).toBe('$2,720.00');
    expect(within(taskEditor(21)).getAllByRole('group')).toHaveLength(2);
    expect(subtotalOf(21)).toBe('$760.00');
    expect(footerTotal()).toBe('$3,480.00');
    // Only the order's two tasks get an editor: task 999 of the draft is dropped.
    expect(taskEditors()).toHaveLength(2);
  });

  it('a draft with corrupt JSON is ignored and removed', async () => {
    localStorage.setItem(DRAFT_KEY, '{"savedAt": "2026-11-30T16:12:00", "values": ');
    renderApp();
    await costsLoaded();

    expect(screen.queryByText('Unsaved draft found')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Restore draft' })).toBeNull();
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
  });
});

// --- 11.7 --------------------------------------------------------------------------------------

describe('costs: touch layout (11.7)', () => {
  it('spec "Captura en celular": at 375 px a new line is a stacked card and quantity, hours and rate use inputMode="decimal"', async () => {
    useViewport(375);
    const { user } = renderApp();
    await costsLoaded();

    await user.click(within(taskEditor(19)).getByRole('button', { name: 'Add line' }));

    const line = lineOf(taskEditor(19), 1);
    expect(line).toHaveAttribute('data-variant', 'card');
    for (const name of ['Quantity', 'Hours', 'Rate'] as const) {
      expect(field(line, name)).toHaveAttribute('inputmode', 'decimal');
    }
    // On a phone the fields have visible labels inside the card.
    expect(within(line).getByText('Line total')).toBeInTheDocument();

    // A full line can be captured and saved from the phone layout.
    await fillLine(user, line, foreman1x6x117);
    expect(within(lineOf(taskEditor(19), 1)).getByText('$702.00')).toBeInTheDocument();
    await user.click(saveButton());
    expect(await screen.findByText('Costs saved')).toBeInTheDocument();
  });

  it('at 1280 px the same line is a row', async () => {
    const { user } = renderApp();
    await costsLoaded();

    await user.click(within(taskEditor(19)).getByRole('button', { name: 'Add line' }));

    expect(lineOf(taskEditor(19), 1)).toHaveAttribute('data-variant', 'row');
  });
});

// --- 17.3 --------------------------------------------------------------------------------------

describe('costs: percentage adjustment and order summary (17.3)', () => {
  const nameField = () => within(orderSummary()).getByRole('textbox', { name: 'Adjustment name' });
  const percentField = () => within(orderSummary()).getByRole('textbox', { name: 'Percentage' });
  const summaryAmount = (label: string) => amountNextTo(label, orderSummary());

  /** Change Order 20 saved with 5 % "Taxes": subtotal $2,782.00, $139.10, amount $2,921.10. */
  const taxedCosts = {
    ...changeOrder20Costs,
    subtotal: 2782,
    adjustmentPercent: 5,
    adjustmentLabel: 'Taxes',
    adjustmentAmount: 139.1,
    amount: 2921.1,
  };

  /** Task 19 with 1×6×117 and 2×6×85 ($1,722.00), then the adjustment typed by the user. */
  async function captureTask19(user: UserEvent, name: string, percent: string) {
    await addLine(user, 19, 1, foreman1x6x117);
    await addLine(user, 19, 2, labor2x6x85);
    if (name) await user.type(nameField(), name);
    if (percent) await user.type(percentField(), percent);
  }

  it('spec "Sin ajuste": the Order summary comes after the tasks with empty fields and no adjustment row', async () => {
    renderApp();
    await costsLoaded();

    const regions = within(costsRegion()).getAllByRole('region');
    expect(regions[regions.length - 1]).toBe(orderSummary());
    expect(
      within(orderSummary()).getByRole('heading', { level: 3, name: 'Order summary' }),
    ).toBeInTheDocument();
    expect(nameField()).toHaveValue('');
    expect(nameField()).toHaveAttribute('placeholder', 'e.g. Taxes');
    expect(percentField()).toHaveValue('');
    expect(percentField()).toHaveAttribute('placeholder', '0');
    expect(within(orderSummary()).queryByText(/%\)$/)).toBeNull();
    expect(summaryAmount('Subtotal')).toBe('$0.00');
    expect(summaryAmount('Order total')).toBe('$0.00');
  });

  it('spec "Con ajuste" (17.3): 1×6×117 and 2×6×85 in task 19 with "Taxes" and 5 show Subtotal $1,722.00, "Taxes (5%)" $86.10 and Order total $1,808.10, also in CostActionsBar', async () => {
    const { user } = renderApp();
    await costsLoaded();

    await captureTask19(user, 'Taxes', '5');

    expect(subtotalOf(19)).toBe('$1,722.00');
    expect(summaryAmount('Subtotal')).toBe('$1,722.00');
    expect(summaryAmount('Taxes (5%)')).toBe('$86.10');
    expect(summaryAmount('Order total')).toBe('$1,808.10');
    expect(footerTotal()).toBe('$1,808.10');
    expect(saveButton()).toBeEnabled();
  });

  it('saving sends a single PUT with adjustmentPercent: 5 and adjustmentLabel: "Taxes", and the saved total shows everywhere', async () => {
    const { user } = renderApp();
    await costsLoaded();
    await captureTask19(user, 'Taxes', '5');

    await user.click(saveButton());

    expect(await screen.findByText('Costs saved')).toBeInTheDocument();
    expect(putBodies).toHaveLength(1);
    expect(await putBodies[0]).toEqual({
      adjustmentPercent: 5,
      adjustmentLabel: 'Taxes',
      tasks: [
        {
          taskId: 19,
          lines: [
            { id: null, category: 'FOREMAN', description: null, quantity: 1, hours: 6, rate: 117 },
            { id: null, category: 'LABOR', description: null, quantity: 2, hours: 6, rate: 85 },
          ],
        },
        { taskId: 21, lines: [] },
      ],
    } satisfies SaveCostsRequest);

    // The form holds the server's response: the same adjustment, clean.
    expect(nameField()).toHaveValue('Taxes');
    expect(percentField()).toHaveValue('5');
    expect(summaryAmount('Taxes (5%)')).toBe('$86.10');
    expect(summaryAmount('Order total')).toBe('$1,808.10');
    expect(footerTotal()).toBe('$1,808.10');
    expect(saveButton()).toBeDisabled();
    // The header shows the saved amount, with the adjustment.
    await waitFor(() => expect(headerTotal()).toBe('$1,808.10'));
  });

  it('spec "Ajuste sin nombre": 5 % without a name sends nothing, marks the name and puts the focus on it', async () => {
    const { user } = renderApp();
    await costsLoaded();
    await captureTask19(user, '', '5');
    // Without a name the row still shows the adjustment, as "Adjustment (5%)".
    expect(summaryAmount('Adjustment (5%)')).toBe('$86.10');

    await user.click(saveButton());

    await waitFor(() => expect(nameField()).toHaveAttribute('aria-invalid', 'true'));
    expect(nameField()).toHaveAccessibleDescription('Name is required when a percentage is set');
    expect(nameField()).toHaveFocus();
    expect(percentField()).not.toHaveAttribute('aria-invalid', 'true');
    expect(putBodies).toHaveLength(0);
    expect(screen.queryByText('Costs saved')).toBeNull();
  });

  it('spec "Porcentaje inválido": with 101 there is no adjustment row, both totals equal the subtotal, and saving shows "Percentage must be between 0 and 100" without a PUT', async () => {
    const { user } = renderApp();
    await costsLoaded();
    await captureTask19(user, 'Taxes', '101');

    expect(within(orderSummary()).queryByText(/%\)$/)).toBeNull();
    expect(summaryAmount('Subtotal')).toBe('$1,722.00');
    expect(summaryAmount('Order total')).toBe('$1,722.00');
    expect(footerTotal()).toBe('$1,722.00');

    await user.click(saveButton());

    await waitFor(() => expect(percentField()).toHaveAttribute('aria-invalid', 'true'));
    expect(percentField()).toHaveAccessibleDescription('Percentage must be between 0 and 100');
    expect(within(orderSummary()).getByText('Percentage must be between 0 and 100')).toBeVisible();
    expect(percentField()).toHaveFocus();
    expect(putBodies).toHaveLength(0);
    expect(screen.queryByText('Costs saved')).toBeNull();
  });

  it('spec "Porcentaje inválido": 5.125 says "Percentage can have at most 2 decimals" and sends nothing', async () => {
    const { user } = renderApp();
    await costsLoaded();
    await captureTask19(user, 'Taxes', '5.125');

    await user.click(saveButton());

    await waitFor(() => expect(percentField()).toHaveAttribute('aria-invalid', 'true'));
    expect(percentField()).toHaveAccessibleDescription('Percentage can have at most 2 decimals');
    expect(putBodies).toHaveLength(0);
  });

  it('saved costs with 5 % "Taxes" load into the summary: $2,782.00, $139.10, $2,921.10, and the header total', async () => {
    seedCosts(store, changeOrder20, taxedCosts);
    renderApp();
    await costsLoaded();

    expect(nameField()).toHaveValue('Taxes');
    expect(percentField()).toHaveValue('5');
    expect(summaryAmount('Subtotal')).toBe('$2,782.00');
    expect(summaryAmount('Taxes (5%)')).toBe('$139.10');
    expect(summaryAmount('Order total')).toBe('$2,921.10');
    expect(footerTotal()).toBe('$2,921.10');
    expect(headerTotal()).toBe('$2,921.10');
    expect(saveButton()).toBeDisabled();
  });

  it('changing only the percentage enables "Save costs"; "Discard changes" restores it', async () => {
    seedCosts(store, changeOrder20, taxedCosts);
    const { user } = renderApp();
    await costsLoaded();
    expect(saveButton()).toBeDisabled();

    await user.clear(percentField());
    await user.type(percentField(), '8.25');

    expect(saveButton()).toBeEnabled();
    expect(discardButton()).toBeEnabled();
    expect(within(slot('footer')).getByText('Unsaved changes')).toBeInTheDocument();
    // 2782 × 8.25 % = 229.515 → $229.52 (half-up).
    expect(summaryAmount('Taxes (8.25%)')).toBe('$229.52');
    expect(footerTotal()).toBe('$3,011.52');

    await user.click(discardButton());

    expect(await screen.findByText('Changes discarded')).toBeInTheDocument();
    expect(percentField()).toHaveValue('5');
    expect(nameField()).toHaveValue('Taxes');
    expect(summaryAmount('Taxes (5%)')).toBe('$139.10');
    expect(footerTotal()).toBe('$2,921.10');
    expect(saveButton()).toBeDisabled();
    expect(discardButton()).toBeDisabled();
    expect(putBodies).toHaveLength(0);
  });

  it('typing the saved percentage back leaves nothing to save', async () => {
    seedCosts(store, changeOrder20, taxedCosts);
    const { user } = renderApp();
    await costsLoaded();

    await user.clear(percentField());
    await user.type(percentField(), '6');
    expect(saveButton()).toBeEnabled();
    await user.clear(percentField());
    await user.type(percentField(), '5');

    expect(saveButton()).toBeDisabled();
  });

  it('clearing the percentage saves 0 % with adjustmentLabel: null', async () => {
    seedCosts(store, changeOrder20, taxedCosts);
    const { user } = renderApp();
    await costsLoaded();

    await user.clear(percentField());
    expect(within(orderSummary()).queryByText(/%\)$/)).toBeNull();
    expect(footerTotal()).toBe('$2,782.00');
    await user.click(saveButton());

    expect(await screen.findByText('Costs saved')).toBeInTheDocument();
    const body = (await putBodies[0]) as SaveCostsRequest;
    expect(body.adjustmentPercent).toBe(0);
    expect(body.adjustmentLabel).toBeNull();
    expect(nameField()).toHaveValue('');
    expect(percentField()).toHaveValue('');
    await waitFor(() => expect(headerTotal()).toBe('$2,782.00'));
  });

  it('with a blank percentage a name of 51 characters does not block the save: the PUT has adjustmentPercent: 0 and adjustmentLabel: null', async () => {
    const { user } = renderApp();
    await costsLoaded();
    await addLine(user, 19, 1, foreman1x6x117);
    await user.type(nameField(), 'x'.repeat(51));
    expect(percentField()).toHaveValue('');

    await user.click(saveButton());

    expect(await screen.findByText('Costs saved')).toBeInTheDocument();
    expect(nameField()).not.toHaveAttribute('aria-invalid', 'true');
    expect(putBodies).toHaveLength(1);
    expect(await putBodies[0]).toEqual({
      adjustmentPercent: 0,
      adjustmentLabel: null,
      tasks: [
        {
          taskId: 19,
          lines: [
            { id: null, category: 'FOREMAN', description: null, quantity: 1, hours: 6, rate: 117 },
          ],
        },
        { taskId: 21, lines: [] },
      ],
    } satisfies SaveCostsRequest);
    // The server saved no name: the form shows what it returned.
    expect(nameField()).toHaveValue('');
    expect(footerTotal()).toBe('$702.00');
  });

  it('spec "Reporte en borrador": a DRAFT (Change Order 9) shows the breakdown with its saved adjustment and no inputs', async () => {
    const order9 = fixtureOrder(9);
    expect(order9.orderStatus).toBe('DRAFT');
    seedCosts(store, order9, {
      changeOrderId: 9,
      subtotal: 702,
      adjustmentPercent: 5,
      adjustmentLabel: 'Taxes',
      adjustmentAmount: 35.1,
      amount: 737.1,
      tasks: [
        {
          taskId: order9.tasks[0].id,
          subtotal: 702,
          lines: [
            {
              id: 1,
              category: 'FOREMAN',
              description: null,
              quantity: 1,
              hours: 6,
              rate: 117,
              total: 702,
            },
          ],
        },
      ],
    });
    renderApp('/change-orders/9');
    await costsLoaded();

    const summary = orderSummary();
    expect(within(summary).queryAllByRole('textbox')).toEqual([]);
    expect(summary.querySelectorAll('input, textarea, select')).toHaveLength(0);
    expect(summaryAmount('Subtotal')).toBe('$702.00');
    expect(summaryAmount('Taxes (5%)')).toBe('$35.10');
    expect(summaryAmount('Order total')).toBe('$737.10');
    expect(footerTotal()).toBe('$737.10');
  });

  it('a DRAFT without an adjustment shows Subtotal and Order total only', async () => {
    renderApp('/change-orders/9');
    await costsLoaded();

    expect(within(orderSummary()).queryAllByRole('textbox')).toEqual([]);
    expect(within(orderSummary()).queryByText(/%\)$/)).toBeNull();
    expect(summaryAmount('Subtotal')).toBe('$0.00');
    expect(summaryAmount('Order total')).toBe('$0.00');
  });

  it('a 400 of the server on the adjustment shows "The server rejected some costs. Check them and try again." and keeps it', async () => {
    server.use(http.put(costsUrl(20), () => errorResponse(400, 'Validation failed')));
    const { user } = renderApp();
    await costsLoaded();
    await captureTask19(user, 'Taxes', '5');

    await user.click(saveButton());

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('The server rejected some costs. Check them and try again.');
    expect(nameField()).toHaveValue('Taxes');
    expect(percentField()).toHaveValue('5');
    expect(footerTotal()).toBe('$1,808.10');
    expect(saveButton()).toBeEnabled();
  });

  it('endSession keeps the adjustment in the draft, and restoring it brings it back', async () => {
    const { user } = renderApp();
    await costsLoaded();
    await captureTask19(user, 'Taxes', '5');

    act(() => endSession('refresh-failed'));

    const stored = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null') as {
      values: CostFormValues;
    } | null;
    expect(stored?.values).toMatchObject({ adjustmentPercent: '5', adjustmentLabel: 'Taxes' });

    act(() => tokenStore.setTokens({ token: 'new-token' }));
    await costsLoaded();
    await user.click(await screen.findByRole('button', { name: 'Restore draft' }));

    expect(await screen.findByText('Draft restored. Review and save.')).toBeInTheDocument();
    expect(nameField()).toHaveValue('Taxes');
    expect(percentField()).toHaveValue('5');
    expect(summaryAmount('Order total')).toBe('$1,808.10');
    expect(footerTotal()).toBe('$1,808.10');
  });

  it('restoring a draft saved before the adjustment existed keeps the saved 5 % "Taxes"', async () => {
    seedCosts(store, changeOrder20, taxedCosts);
    // Only tasks: the shape of a draft saved before group 17.
    storeDraft({ tasks: draftValues.tasks });
    const { user } = renderApp();
    await costsLoaded();

    await user.click(screen.getByRole('button', { name: 'Restore draft' }));

    expect(await screen.findByText('Draft restored. Review and save.')).toBeInTheDocument();
    expect(subtotalOf(19)).toBe('$2,720.00');
    expect(nameField()).toHaveValue('Taxes');
    expect(percentField()).toHaveValue('5');
    // Task 19 from the draft ($2,720.00) + task 21 of the draft, empty: 2720 × 5 % = 136.
    expect(summaryAmount('Subtotal')).toBe('$2,720.00');
    expect(summaryAmount('Taxes (5%)')).toBe('$136.00');
    expect(footerTotal()).toBe('$2,856.00');
  });

  it('at 375 px the summary fields are stacked before the breakdown and the percentage uses inputMode="decimal"', async () => {
    useViewport(375);
    const { user } = renderApp();
    await costsLoaded();
    await captureTask19(user, 'Taxes', '5');

    expect(percentField()).toHaveAttribute('inputmode', 'decimal');
    const subtotalLabel = within(orderSummary()).getByText('Subtotal');
    expect(
      percentField().compareDocumentPosition(subtotalLabel) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(summaryAmount('Order total')).toBe('$1,808.10');
    await user.click(saveButton());
    expect(await screen.findByText('Costs saved')).toBeInTheDocument();
  });
});

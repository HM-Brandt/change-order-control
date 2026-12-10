// @vitest-environment node
/// <reference types="node" />
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { changeOrder20, changeOrders } from '@/mocks/fixtures/changeOrders';
import { changeOrder20Costs, saveChangeOrder20Costs } from '@/mocks/fixtures/costs';
import type { ChangeOrderCosts, ChangeOrderResponseDTO, SaveCostsRequest } from '@/types';
import { createCostsStore } from './costsStore';
import {
  applyStoredAmounts,
  createAmountOverlayHandlers,
  createCostsHandlers,
  type LoadOrder,
} from './handlers/costs';
import { validateCosts } from './validateCosts';

// ---------------------------------------------------------------------------------------------
// A real HTTP server plays job-management for the overlay handlers' `fetch(bypass(request))`.
// ---------------------------------------------------------------------------------------------
const PREFIX = '/api/v2/job-management/change-order';

function realJobManagement(): Server {
  return createServer((req, res) => {
    const path = req.url ?? '';
    const send = (status: number, body: unknown) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    if (path === `${PREFIX}/all`) return send(200, changeOrders);
    const byJob = path.match(new RegExp(`^${PREFIX}/job/(\\d+)$`));
    if (byJob)
      return send(
        200,
        changeOrders.filter((o) => o.jobId === Number(byJob[1])),
      );
    const byId = path.match(new RegExp(`^${PREFIX}/(\\d+)$`));
    const order = byId && changeOrders.find((o) => o.id === Number(byId[1]));
    if (order) return send(200, order);
    return send(404, { message: 'Change order not found', status: 404, timestamp: 'x' });
  });
}

// ---------------------------------------------------------------------------------------------
// MSW: the costs handlers with a loadOrder that reads the fixtures, plus the amount overlay.
// ---------------------------------------------------------------------------------------------
const store = createCostsStore();
const loadOrder: LoadOrder = async (id) => changeOrders.find((order) => order.id === id) ?? null;
const server = setupServer(
  ...createCostsHandlers({ store, loadOrder }),
  ...createAmountOverlayHandlers(store),
);

let realServer: Server;
let BASE: string;

beforeAll(async () => {
  realServer = realJobManagement();
  await new Promise<void>((resolve) => realServer.listen(0, '127.0.0.1', resolve));
  const { port } = realServer.address() as AddressInfo;
  BASE = `http://127.0.0.1:${port}${PREFIX}`;
  server.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => store.reset());
afterAll(async () => {
  server.close();
  await new Promise<void>((resolve) => realServer.close(() => resolve()));
});

interface JsonResponse<T = unknown> {
  status: number;
  body: T;
}

async function getCosts(id: number): Promise<JsonResponse> {
  const response = await fetch(`${BASE}/${id}/costs`);
  return { status: response.status, body: await response.json() };
}

async function putCosts(id: number, body: unknown): Promise<JsonResponse> {
  const response = await fetch(`${BASE}/${id}/costs`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}

/** Change Order 20's lines as the client could send them, with made-up totals on top. */
function bodyWithFakeTotals(): unknown {
  return {
    amount: 1,
    tasks: changeOrder20Costs.tasks.map((task) => ({
      taskId: task.taskId,
      subtotal: 123456.78,
      lines: task.lines.map((line) => ({ ...line, total: 99999.99 })),
    })),
  };
}

const allLineIds = (costs: ChangeOrderCosts) =>
  costs.tasks.flatMap((task) => task.lines.map((line) => line.id));

const DRAFT_ORDER_ID = 9;
const MISSING_ORDER_ID = 999;

describe('GET .../costs (4.3, D7)', () => {
  it('before any save: every task of the order with no lines, subtotal 0 and amount 0', async () => {
    const response = await getCosts(20);

    expect(response).toEqual({
      status: 200,
      body: {
        changeOrderId: 20,
        subtotal: 0,
        adjustmentPercent: 0,
        adjustmentLabel: null,
        adjustmentAmount: 0,
        amount: 0,
        tasks: [
          { taskId: 19, subtotal: 0, lines: [] },
          { taskId: 21, subtotal: 0, lines: [] },
        ],
      },
    });
  });

  it('404 with the job-management error body when the order does not exist', async () => {
    const response = await getCosts(MISSING_ORDER_ID);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      message: 'Change order not found',
      status: 404,
      timestamp: expect.any(String),
    });
  });
});

describe('PUT .../costs (4.3, D7)', () => {
  it('PUT then GET returns the same lines with the totals recalculated by the mock, ignoring fake client totals', async () => {
    const saved = await putCosts(20, bodyWithFakeTotals());

    expect(saved.status).toBe(200);
    // 1×6×117 = 702, 2×6×85 = 1020, 1×300 = 300 → 2022; 1×4×117 = 468, 1×292 = 292 → 760; 2782.
    expect(saved.body).toEqual(changeOrder20Costs);

    const loaded = await getCosts(20);
    expect(loaded).toEqual({ status: 200, body: changeOrder20Costs });
  });

  it('the README PUT example: task 19 adds up to 2322.00 and amount to 3082.00', async () => {
    const saved = await putCosts(20, saveChangeOrder20Costs);
    const costs = saved.body as ChangeOrderCosts;

    expect(saved.status).toBe(200);
    expect(costs.tasks.map((task) => task.subtotal)).toEqual([2322, 760]);
    expect(costs.amount).toBe(3082);
    const dumpster = costs.tasks[0].lines[3];
    expect(dumpster).toMatchObject({ category: 'DUMPSTER', description: '1/2 load', total: 300 });
    expect(dumpster.id).toEqual(expect.any(Number));
  });

  it('assigns a new id to every id: null line, never repeating an id of the same request', async () => {
    // The new DUMPSTER line of task 19 comes before task 21's existing lines 8 and 9.
    const saved = await putCosts(20, saveChangeOrder20Costs);
    const ids = allLineIds(saved.body as ChangeOrderCosts);

    expect(ids.slice(0, 3)).toEqual([5, 6, 7]);
    expect(ids.slice(4)).toEqual([8, 9]);
    const repeated = ids.filter((id, index) => ids.indexOf(id) !== index);
    expect(repeated, `line ids ${JSON.stringify(ids)}`).toEqual([]);
  });

  it('assigns distinct ids to new lines and keeps them on the next save', async () => {
    const first = await putCosts(20, {
      tasks: [
        {
          taskId: 19,
          lines: [
            { id: null, category: 'FOREMAN', description: null, quantity: 1, hours: 6, rate: 117 },
            { id: null, category: 'LABOR', description: null, quantity: 2, hours: 6, rate: 85 },
          ],
        },
        {
          taskId: 21,
          lines: [
            { id: null, category: 'TOOL', description: null, quantity: 1, hours: null, rate: 50 },
          ],
        },
      ],
    });
    const firstCosts = first.body as ChangeOrderCosts;
    const firstIds = allLineIds(firstCosts);

    expect(firstIds.every((id) => Number.isInteger(id) && id > 0)).toBe(true);
    expect(new Set(firstIds).size).toBe(3);

    // Resend what came back, plus one new line.
    const second = await putCosts(20, {
      tasks: firstCosts.tasks.map((task, index) => ({
        taskId: task.taskId,
        lines: [
          ...task.lines,
          ...(index === 0
            ? [
                {
                  id: null,
                  category: 'MATERIAL',
                  description: null,
                  quantity: 3,
                  hours: null,
                  rate: 10,
                },
              ]
            : []),
        ],
      })),
    });
    const secondIds = allLineIds(second.body as ChangeOrderCosts);

    expect(second.status).toBe(200);
    expect(secondIds.filter((id) => firstIds.includes(id))).toEqual(firstIds);
    expect(new Set(secondIds).size).toBe(4);
  });

  it('replaces every line: lines and tasks left out of the body are deleted', async () => {
    await putCosts(20, changeOrder20Costs);

    const saved = await putCosts(20, {
      tasks: [
        {
          taskId: 19,
          lines: [
            { id: 5, category: 'FOREMAN', description: null, quantity: 1, hours: 6, rate: 117 },
          ],
        },
      ],
    });

    const expected = {
      changeOrderId: 20,
      subtotal: 702,
      adjustmentPercent: 0,
      adjustmentLabel: null,
      adjustmentAmount: 0,
      amount: 702,
      tasks: [
        {
          taskId: 19,
          subtotal: 702,
          lines: [
            {
              id: 5,
              category: 'FOREMAN',
              description: null,
              quantity: 1,
              hours: 6,
              rate: 117,
              total: 702,
            },
          ],
        },
        { taskId: 21, subtotal: 0, lines: [] },
      ],
    };
    expect(saved).toEqual({ status: 200, body: expected });
    expect(await getCosts(20)).toEqual({ status: 200, body: expected });
  });

  it('answers with every task of the order, in the order of order.tasks', async () => {
    const reversed: SaveCostsRequest = {
      adjustmentPercent: 0,
      adjustmentLabel: null,
      tasks: [...saveChangeOrder20Costs.tasks].reverse(),
    };

    const saved = await putCosts(20, reversed);

    expect((saved.body as ChangeOrderCosts).tasks.map((task) => task.taskId)).toEqual([19, 21]);
  });

  it('rounds half-up to 2 decimals on the server side', async () => {
    const saved = await putCosts(20, {
      tasks: [
        {
          taskId: 19,
          // 1 × 1.5 × 10.05 = 15.075 → 15.08 (half-up)
          lines: [
            {
              id: null,
              category: 'LABOR',
              description: null,
              quantity: 1,
              hours: 1.5,
              rate: 10.05,
            },
          ],
        },
      ],
    });

    const costs = saved.body as ChangeOrderCosts;
    expect(costs.tasks[0].lines[0].total).toBe(15.08);
    expect(costs.tasks[0].subtotal).toBe(15.08);
    expect(costs.amount).toBe(15.08);
  });

  it('409 when the order is not FINALIZED (DRAFT), and nothing is saved', async () => {
    const draft = changeOrders.find((order) => order.id === DRAFT_ORDER_ID)!;
    expect(draft.orderStatus).toBe('DRAFT');

    const response = await putCosts(DRAFT_ORDER_ID, {
      tasks: [
        {
          taskId: draft.tasks[0].id,
          lines: [
            { id: null, category: 'LABOR', description: null, quantity: 1, hours: 1, rate: 10 },
          ],
        },
      ],
    });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      message: 'Costs can only be saved on finalized change orders',
      status: 409,
      timestamp: expect.any(String),
    });
    expect((await getCosts(DRAFT_ORDER_ID)).body).toMatchObject({ amount: 0 });
  });

  it('404 when the order does not exist', async () => {
    const response = await putCosts(MISSING_ORDER_ID, saveChangeOrder20Costs);

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ message: 'Change order not found', status: 404 });
  });

  it('400 with quantity 0 (spec "Cantidad inválida") and nothing is saved', async () => {
    await putCosts(20, changeOrder20Costs);

    const response = await putCosts(20, {
      tasks: [
        {
          taskId: 19,
          lines: [
            { id: null, category: 'LABOR', description: null, quantity: 0, hours: 6, rate: 85 },
          ],
        },
      ],
    });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      message: 'Validation failed',
      status: 400,
      timestamp: expect.any(String),
      errors: [{ path: 'tasks[0].lines[0].quantity', message: expect.any(String) }],
    });
    expect((await getCosts(20)).body).toEqual(changeOrder20Costs);
  });

  it('400 with an OTHER line without description (spec "OTHER sin descripción")', async () => {
    const response = await putCosts(20, {
      tasks: [
        {
          taskId: 21,
          lines: [
            { id: null, category: 'OTHER', description: '   ', quantity: 1, hours: null, rate: 5 },
            { id: null, category: 'OTHER', description: null, quantity: 1, hours: null, rate: 5 },
          ],
        },
      ],
    });

    expect(response.status).toBe(400);
    expect(
      (response.body as { errors: Array<{ path: string }> }).errors.map((e) => e.path),
    ).toEqual(['tasks[0].lines[0].description', 'tasks[0].lines[1].description']);
    expect((await getCosts(20)).body).toMatchObject({ amount: 0 });
  });

  it('400 when two lines share an id (even in different tasks), and nothing is saved', async () => {
    await putCosts(20, changeOrder20Costs);

    const response = await putCosts(20, {
      tasks: [
        {
          taskId: 19,
          lines: [
            { id: 5, category: 'FOREMAN', description: null, quantity: 1, hours: 6, rate: 117 },
          ],
        },
        {
          taskId: 21,
          lines: [
            { id: null, category: 'LABOR', description: null, quantity: 1, hours: 2, rate: 85 },
            { id: 5, category: 'FOREMAN', description: null, quantity: 1, hours: 4, rate: 117 },
          ],
        },
      ],
    });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      message: 'Validation failed',
      status: 400,
      timestamp: expect.any(String),
      errors: [{ path: 'tasks[1].lines[1].id', message: 'Line id is repeated in this request' }],
    });
    expect(await getCosts(20)).toEqual({ status: 200, body: changeOrder20Costs });
  });

  it('400 when the body is not JSON or has no tasks array', async () => {
    const response = await fetch(`${BASE}/20/costs`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: 'not json',
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ message: 'Validation failed', status: 400 });
    expect((await putCosts(20, {})).status).toBe(400);
  });
});

describe('validateCosts (spec "Validación de líneas")', () => {
  const valid = {
    id: null,
    category: 'LABOR',
    description: null,
    quantity: 1,
    hours: null,
    rate: 10,
  };
  const bodyWith = (line: Record<string, unknown>, taskId = 19) => ({
    tasks: [{ taskId, lines: [{ ...valid, ...line }] }],
  });
  const pathsOf = (body: unknown) => validateCosts(changeOrder20, body).map((e) => e.path);

  it('accepts the fixture bodies', () => {
    expect(validateCosts(changeOrder20, saveChangeOrder20Costs)).toEqual([]);
    expect(validateCosts(changeOrder20, changeOrder20Costs)).toEqual([]);
  });

  it.each([
    ['quantity 0', { quantity: 0 }, 'tasks[0].lines[0].quantity'],
    ['negative quantity', { quantity: -1 }, 'tasks[0].lines[0].quantity'],
    ['hours 0', { hours: 0 }, 'tasks[0].lines[0].hours'],
    ['negative rate', { rate: -0.01 }, 'tasks[0].lines[0].rate'],
    ['rate with 3 decimals', { rate: 10.005 }, 'tasks[0].lines[0].rate'],
    ['category outside the 7', { category: 'FOO' }, 'tasks[0].lines[0].category'],
    [
      'OTHER without description',
      { category: 'OTHER', description: '' },
      'tasks[0].lines[0].description',
    ],
    ['quantity as text', { quantity: '1' }, 'tasks[0].lines[0].quantity'],
  ])('rejects %s', (_label, line, path) => {
    expect(pathsOf(bodyWith(line))).toEqual([path]);
  });

  it.each([
    ['rate 0', { rate: 0 }],
    ['rate with 2 decimals', { rate: 117.25 }],
    ['hours null', { hours: null }],
    ['fractional hours', { hours: 1.5 }],
    ['OTHER with description', { category: 'OTHER', description: 'Permit' }],
  ])('accepts %s', (_label, line) => {
    expect(pathsOf(bodyWith(line))).toEqual([]);
  });

  it('rejects a taskId that does not belong to the order', () => {
    expect(pathsOf(bodyWith({}, 4))).toEqual(['tasks[0].taskId']);
  });

  it('flags every invalid field of every line', () => {
    const body = {
      tasks: [
        {
          taskId: 19,
          lines: [
            { ...valid, quantity: 0, rate: -1 },
            { ...valid, category: 'OTHER', description: null, hours: 0 },
          ],
        },
      ],
    };

    expect(pathsOf(body)).toEqual([
      'tasks[0].lines[0].quantity',
      'tasks[0].lines[0].rate',
      'tasks[0].lines[1].description',
      'tasks[0].lines[1].hours',
    ]);
  });

  describe('repeated line ids (D7, C2)', () => {
    const REPEATED = 'Line id is repeated in this request';

    it('the same id in two different tasks: exactly one error, on the second appearance', () => {
      const body = {
        tasks: [
          {
            taskId: 19,
            lines: [
              { ...valid, id: 5 },
              { ...valid, id: 8 },
            ],
          },
          {
            taskId: 21,
            lines: [
              { ...valid, id: 6 },
              { ...valid, id: 8 },
            ],
          },
        ],
      };

      expect(validateCosts(changeOrder20, body)).toEqual([
        { path: 'tasks[1].lines[1].id', message: REPEATED },
      ]);
    });

    it('the same id twice inside one task: error on the second line', () => {
      const body = {
        tasks: [
          {
            taskId: 19,
            lines: [
              { ...valid, id: 7 },
              { ...valid, id: 7 },
            ],
          },
        ],
      };

      expect(validateCosts(changeOrder20, body)).toEqual([
        { path: 'tasks[0].lines[1].id', message: REPEATED },
      ]);
    });

    it('an id repeated three times gives one error per extra appearance', () => {
      const body = {
        tasks: [
          {
            taskId: 19,
            lines: [
              { ...valid, id: 9 },
              { ...valid, id: 9 },
            ],
          },
          { taskId: 21, lines: [{ ...valid, id: 9 }] },
        ],
      };

      expect(pathsOf(body)).toEqual(['tasks[0].lines[1].id', 'tasks[1].lines[0].id']);
    });

    it('several id: null lines are not repeated ids', () => {
      const body = {
        tasks: [
          { taskId: 19, lines: [valid, valid, valid] },
          { taskId: 21, lines: [valid] },
        ],
      };

      expect(validateCosts(changeOrder20, body)).toEqual([]);
    });

    it('a non-integer id repeated only gives the format error', () => {
      const body = {
        tasks: [
          {
            taskId: 19,
            lines: [
              { ...valid, id: 1.5 },
              { ...valid, id: 1.5 },
            ],
          },
        ],
      };

      expect(validateCosts(changeOrder20, body)).toEqual([
        { path: 'tasks[0].lines[0].id', message: 'Line id must be an integer or null' },
        { path: 'tasks[0].lines[1].id', message: 'Line id must be an integer or null' },
      ]);
    });
  });
});

describe('amount overlay (4.3: the list reflects what was saved in the mock)', () => {
  async function getJson<T>(path: string): Promise<JsonResponse<T>> {
    const response = await fetch(`${BASE}${path}`);
    return { status: response.status, body: (await response.json()) as T };
  }
  const amountOf20 = (orders: ChangeOrderResponseDTO[]) =>
    orders.find((order) => order.id === 20)?.amount;

  it('passes the real data through untouched while nothing is saved', async () => {
    expect(await getJson('/all')).toEqual({ status: 200, body: changeOrders });
    expect(await getJson('/20')).toEqual({ status: 200, body: changeOrder20 });
  });

  it('after a save, /all, /job/{jobId} and /{id} show the saved amount of that order only', async () => {
    await putCosts(20, changeOrder20Costs);

    const all = await getJson<ChangeOrderResponseDTO[]>('/all');
    expect(all.status).toBe(200);
    expect(amountOf20(all.body)).toBe(2782);
    expect(all.body.filter((order) => order.id !== 20)).toEqual(
      changeOrders.filter((order) => order.id !== 20),
    );

    const byJob = await getJson<ChangeOrderResponseDTO[]>('/job/7');
    expect(byJob.body).toHaveLength(18);
    expect(amountOf20(byJob.body)).toBe(2782);

    const one = await getJson<ChangeOrderResponseDTO>('/20');
    expect(one.body).toEqual({ ...changeOrder20, amount: 2782 });
  });

  it('a real error passes through with its status', async () => {
    const response = await getJson('/999');

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ message: 'Change order not found', status: 404 });
  });

  it('applyStoredAmounts only replaces amount on orders with saved costs', () => {
    const local = createCostsStore();
    local.save(changeOrder20, saveChangeOrder20Costs);

    const result = applyStoredAmounts(changeOrders, local);

    expect(amountOf20(result)).toBe(3082);
    expect(result.find((order) => order.id === 7)?.amount).toBe(1);
    expect(result.filter((order) => order.id !== 20)).toEqual(
      changeOrders.filter((order) => order.id !== 20),
    );
  });
});

describe('adjustment in the /costs mock (17.2, D7)', () => {
  /** Change Order 20's lines ($2,782.00) with the given adjustment. */
  const taxedBody = (adjustment: Record<string, unknown>) => ({
    ...adjustment,
    tasks: saveChangeOrder20Costs.tasks.map((task, index) => ({
      taskId: task.taskId,
      // Without the new DUMPSTER line: the lines of changeOrder20Costs, 2782.00.
      lines: index === 0 ? task.lines.slice(0, 3) : task.lines,
    })),
  });

  it('spec "Con ajuste": PUT with 5 / "Taxes" answers subtotal 2782, adjustmentAmount 139.1, amount 2921.1', async () => {
    const saved = await putCosts(20, taxedBody({ adjustmentPercent: 5, adjustmentLabel: 'Taxes' }));

    expect(saved.status).toBe(200);
    expect(saved.body).toEqual({
      ...changeOrder20Costs,
      subtotal: 2782,
      adjustmentPercent: 5,
      adjustmentLabel: 'Taxes',
      adjustmentAmount: 139.1,
      amount: 2921.1,
    });
    expect(await getCosts(20)).toEqual(saved);
  });

  it('spec "Redondeo del ajuste": 8.25 % of 149.99 → 12.37 (half-up), amount 162.36', async () => {
    const saved = await putCosts(20, {
      adjustmentPercent: 8.25,
      adjustmentLabel: 'Sales tax',
      tasks: [
        {
          taskId: 19,
          // 3 × 1.5 × 33.33 = 149.985 → 149.99
          lines: [
            {
              id: null,
              category: 'LABOR',
              description: null,
              quantity: 3,
              hours: 1.5,
              rate: 33.33,
            },
          ],
        },
      ],
    });

    expect(saved.status).toBe(200);
    expect(saved.body).toMatchObject({
      subtotal: 149.99,
      adjustmentPercent: 8.25,
      adjustmentLabel: 'Sales tax',
      adjustmentAmount: 12.37,
      amount: 162.36,
    });
  });

  it('a body without adjustmentPercent is accepted as 0: no adjustment, amount = subtotal', async () => {
    const saved = await putCosts(20, { tasks: saveChangeOrder20Costs.tasks });

    expect(saved.status).toBe(200);
    expect(saved.body).toMatchObject({
      subtotal: 3082,
      adjustmentPercent: 0,
      adjustmentLabel: null,
      adjustmentAmount: 0,
      amount: 3082,
    });
  });

  it('with 0 % the label is saved as null even if the body sends one', async () => {
    const saved = await putCosts(20, taxedBody({ adjustmentPercent: 0, adjustmentLabel: 'Taxes' }));

    expect(saved.status).toBe(200);
    expect(saved.body).toMatchObject({ adjustmentPercent: 0, adjustmentLabel: null, amount: 2782 });
  });

  it.each([
    ['101', { adjustmentPercent: 101, adjustmentLabel: 'Taxes' }, 'adjustmentPercent'],
    ['-1', { adjustmentPercent: -1, adjustmentLabel: 'Taxes' }, 'adjustmentPercent'],
    [
      '3 decimals (5.125)',
      { adjustmentPercent: 5.125, adjustmentLabel: 'Taxes' },
      'adjustmentPercent',
    ],
    ['a text percent', { adjustmentPercent: '5', adjustmentLabel: 'Taxes' }, 'adjustmentPercent'],
    [
      '5 % without label (null)',
      { adjustmentPercent: 5, adjustmentLabel: null },
      'adjustmentLabel',
    ],
    ['5 % without label (missing)', { adjustmentPercent: 5 }, 'adjustmentLabel'],
    ['5 % with a blank label', { adjustmentPercent: 5, adjustmentLabel: '   ' }, 'adjustmentLabel'],
    [
      'a label of 51 characters',
      { adjustmentPercent: 5, adjustmentLabel: 'x'.repeat(51) },
      'adjustmentLabel',
    ],
  ])('400 with %s, at path %s, and nothing is saved', async (_label, adjustment, path) => {
    await putCosts(20, changeOrder20Costs);

    const response = await putCosts(20, taxedBody(adjustment));

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      message: 'Validation failed',
      status: 400,
      timestamp: expect.any(String),
      errors: [{ path, message: expect.any(String) }],
    });
    expect(await getCosts(20)).toEqual({ status: 200, body: changeOrder20Costs });
  });

  it('validateCosts: limits 0 and 100 and 2 decimals are valid; a 50-character label is valid', () => {
    const tasks = saveChangeOrder20Costs.tasks;
    expect(
      validateCosts(changeOrder20, { adjustmentPercent: 0, adjustmentLabel: null, tasks }),
    ).toEqual([]);
    expect(
      validateCosts(changeOrder20, { adjustmentPercent: 100, adjustmentLabel: 'All', tasks }),
    ).toEqual([]);
    expect(
      validateCosts(changeOrder20, {
        adjustmentPercent: 8.25,
        adjustmentLabel: 'x'.repeat(50),
        tasks,
      }),
    ).toEqual([]);
  });

  it('validateCosts: adjustment and line errors come together', () => {
    const paths = validateCosts(changeOrder20, {
      adjustmentPercent: 101,
      adjustmentLabel: 'Taxes',
      tasks: [
        {
          taskId: 19,
          lines: [
            { id: null, category: 'LABOR', description: null, quantity: 0, hours: null, rate: 1 },
          ],
        },
      ],
    }).map((error) => error.path);
    expect(paths).toEqual(
      expect.arrayContaining(['adjustmentPercent', 'tasks[0].lines[0].quantity']),
    );
    expect(paths).toHaveLength(2);
  });

  it('the overlay: after saving 5 % "Taxes", /all, /job/7 and /20 show amount 2921.1 with the adjustment', async () => {
    await putCosts(20, taxedBody({ adjustmentPercent: 5, adjustmentLabel: 'Taxes' }));
    const overlay = { amount: 2921.1, adjustmentPercent: 5, adjustmentLabel: 'Taxes' };

    const all = (await (await fetch(`${BASE}/all`)).json()) as ChangeOrderResponseDTO[];
    expect(all.find((order) => order.id === 20)).toEqual({ ...changeOrder20, ...overlay });
    expect(all.filter((order) => order.id !== 20)).toEqual(
      changeOrders.filter((order) => order.id !== 20),
    );

    const byJob = (await (await fetch(`${BASE}/job/7`)).json()) as ChangeOrderResponseDTO[];
    expect(byJob.find((order) => order.id === 20)).toEqual({ ...changeOrder20, ...overlay });

    const one = (await (await fetch(`${BASE}/20`)).json()) as ChangeOrderResponseDTO;
    expect(one).toEqual({ ...changeOrder20, ...overlay });
  });

  it('storedOverlay: undefined before a save; amount and adjustment after it', () => {
    const local = createCostsStore();
    expect(local.storedOverlay(20)).toBeUndefined();

    local.save(changeOrder20, {
      adjustmentPercent: 5,
      adjustmentLabel: 'Taxes',
      tasks: taxedBody({}).tasks,
    });

    expect(local.storedOverlay(20)).toEqual({
      amount: 2921.1,
      adjustmentPercent: 5,
      adjustmentLabel: 'Taxes',
    });
    expect(local.storedOverlay(7)).toBeUndefined();
  });

  it("GET before any save answers the order's own adjustment with every amount at 0", async () => {
    const taxedOrder = { ...changeOrder20, adjustmentPercent: 5, adjustmentLabel: 'Taxes' };
    // Runtime handlers take precedence over the initial ones until resetHandlers().
    server.use(
      ...createCostsHandlers({ store: createCostsStore(), loadOrder: async () => taxedOrder }),
    );
    try {
      const response = await getCosts(20);
      expect(response).toEqual({
        status: 200,
        body: {
          changeOrderId: 20,
          subtotal: 0,
          adjustmentPercent: 5,
          adjustmentLabel: 'Taxes',
          adjustmentAmount: 0,
          amount: 0,
          tasks: [
            { taskId: 19, subtotal: 0, lines: [] },
            { taskId: 21, subtotal: 0, lines: [] },
          ],
        },
      });
    } finally {
      server.resetHandlers();
    }
  });
});

import { describe, expect, it } from 'vitest';
import { changeOrder20, changeOrders } from '@/mocks/fixtures/changeOrders';
import type { ChangeOrderResponseDTO } from '@/types';
import * as data from '@/data';
import { isUncostedFinalized, summarizeByJob, toReportCost } from './summarizeByJob';

/** A real order (Change Order 20) with the fields each case cares about overridden. */
function order(overrides: Partial<ChangeOrderResponseDTO>): ChangeOrderResponseDTO {
  return { ...changeOrder20, ...overrides };
}

describe('summarizeByJob (4.1, spec "Conteo de reportes por costear")', () => {
  it('3 orders: 2 FINALIZED with amount 0 and 1 DRAFT -> { total: 3, uncostedFinalized: 2 }', () => {
    const summary = summarizeByJob([
      order({ id: 1, jobId: 7, orderStatus: 'FINALIZED', amount: 0 }),
      order({ id: 2, jobId: 7, orderStatus: 'FINALIZED', amount: 0 }),
      order({ id: 3, jobId: 7, orderStatus: 'DRAFT', amount: 0 }),
    ]);

    expect(summary).toEqual([{ jobId: 7, total: 3, uncostedFinalized: 2 }]);
  });

  it('a FINALIZED order with amount > 0 is counted in total but not as pending', () => {
    const summary = summarizeByJob([
      order({ id: 1, jobId: 7, orderStatus: 'FINALIZED', amount: 2782 }),
      order({ id: 2, jobId: 7, orderStatus: 'FINALIZED', amount: 0.01 }),
      order({ id: 3, jobId: 7, orderStatus: 'FINALIZED', amount: 0 }),
    ]);

    expect(summary).toEqual([{ jobId: 7, total: 3, uncostedFinalized: 1 }]);
  });

  it('a DRAFT order is never pending, even with amount 0', () => {
    const summary = summarizeByJob([order({ id: 1, jobId: 7, orderStatus: 'DRAFT', amount: 0 })]);

    expect(summary).toEqual([{ jobId: 7, total: 1, uncostedFinalized: 0 }]);
  });

  it('a FINALIZED order with an amount that cannot be parsed counts as 0 (pending)', () => {
    const summary = summarizeByJob([
      order({ id: 1, jobId: 7, orderStatus: 'FINALIZED', amount: Number.NaN }),
      order({ id: 2, jobId: 7, orderStatus: 'FINALIZED', amount: null as unknown as number }),
    ]);

    expect(summary).toEqual([{ jobId: 7, total: 2, uncostedFinalized: 2 }]);
  });

  it('groups by jobId keeping the order in which each job first appears', () => {
    const summary = summarizeByJob([
      order({ id: 1, jobId: 12, orderStatus: 'FINALIZED', amount: 0 }),
      order({ id: 2, jobId: 7, orderStatus: 'DRAFT', amount: 0 }),
      order({ id: 3, jobId: 12, orderStatus: 'FINALIZED', amount: 300 }),
      order({ id: 4, jobId: 1, orderStatus: 'FINALIZED', amount: 0 }),
    ]);

    expect(summary).toEqual([
      { jobId: 12, total: 2, uncostedFinalized: 1 },
      { jobId: 7, total: 1, uncostedFinalized: 0 },
      { jobId: 1, total: 1, uncostedFinalized: 1 },
    ]);
  });

  it('an empty list gives an empty summary', () => {
    expect(summarizeByJob([])).toEqual([]);
  });

  it('real fixtures: job 7 has 18 orders (3 DRAFT, 15 FINALIZED at 0) and job 8 has 1 costed', () => {
    expect(summarizeByJob(changeOrders)).toEqual([
      { jobId: 7, total: 18, uncostedFinalized: 15 },
      { jobId: 8, total: 1, uncostedFinalized: 0 },
    ]);
  });

  it('does not mutate the input orders', () => {
    const input = [order({ id: 1, jobId: 7 })];
    const copy = structuredClone(input);

    summarizeByJob(input);

    expect(input).toEqual(copy);
  });
});

describe('toReportCost (13.1, spec "Costo de cada reporte")', () => {
  it('spec "Reporte pendiente de costear": FINALIZED with amount 0 → pending (Change Order 20)', () => {
    expect(changeOrder20).toMatchObject({ orderStatus: 'FINALIZED', amount: 0 });

    expect(toReportCost(changeOrder20)).toEqual({ state: 'pending' });
  });

  it('spec "Reporte costeado": amount 1250 → costed with that amount', () => {
    expect(toReportCost(order({ orderStatus: 'FINALIZED', amount: 1250 }))).toEqual({
      state: 'costed',
      amount: 1250,
    });
  });

  it('a DRAFT with amount > 0 is costed too (only the amount decides)', () => {
    expect(toReportCost(order({ orderStatus: 'DRAFT', amount: 2782 }))).toEqual({
      state: 'costed',
      amount: 2782,
    });
  });

  it('keeps the cents: 0.01 is costed, not pending', () => {
    expect(toReportCost(order({ orderStatus: 'FINALIZED', amount: 0.01 }))).toEqual({
      state: 'costed',
      amount: 0.01,
    });
  });

  it('spec "Borrador sin costo": DRAFT with amount 0 → none', () => {
    expect(toReportCost(order({ orderStatus: 'DRAFT', amount: 0 }))).toEqual({ state: 'none' });
  });

  it.each([
    ['NaN', Number.NaN],
    ['null', null],
    ['undefined', undefined],
    ['Infinity', Number.POSITIVE_INFINITY],
    ['a string', 'abc'],
  ])('FINALIZED with an invalid amount (%s) → pending', (_label, amount) => {
    expect(
      toReportCost(order({ orderStatus: 'FINALIZED', amount: amount as unknown as number })),
    ).toEqual({ state: 'pending' });
  });

  it.each([
    ['NaN', Number.NaN],
    ['null', null],
  ])('DRAFT with an invalid amount (%s) → none', (_label, amount) => {
    expect(
      toReportCost(order({ orderStatus: 'DRAFT', amount: amount as unknown as number })),
    ).toEqual({ state: 'none' });
  });

  it('a negative amount is neither pending nor costed → none', () => {
    expect(toReportCost(order({ orderStatus: 'FINALIZED', amount: -5 }))).toEqual({
      state: 'none',
    });
  });

  it('pending follows the same rule as the job count: pending ⇔ isUncostedFinalized, for every fixture', () => {
    for (const item of changeOrders) {
      expect(toReportCost(item).state === 'pending', `order ${item.id}`).toBe(
        isUncostedFinalized(item),
      );
    }
    // Job 7: 15 pending, as in "15 pending costs"; the 3 DRAFT show "—". Job 8 (order 7, amount 1) is costed.
    const job7 = changeOrders.filter((item) => item.jobId === 7).map(toReportCost);
    expect(job7.filter((cost) => cost.state === 'pending')).toHaveLength(15);
    expect(job7.filter((cost) => cost.state === 'none')).toHaveLength(3);
    const order7 = changeOrders.find((item) => item.id === 7);
    expect(order7 && toReportCost(order7)).toEqual({ state: 'costed', amount: 1 });
  });

  it('does not mutate the order', () => {
    const input = order({ orderStatus: 'FINALIZED', amount: 1250 });
    const copy = structuredClone(input);

    toReportCost(input);

    expect(input).toEqual(copy);
  });

  it('isUncostedFinalized and toReportCost are exported from @/data', () => {
    expect(data.toReportCost).toBe(toReportCost);
    expect(data.isUncostedFinalized).toBe(isUncostedFinalized);
  });
});

describe('isUncostedFinalized (13.1)', () => {
  it.each([
    ['FINALIZED', 0, true],
    ['FINALIZED', Number.NaN, true],
    ['FINALIZED', 1250, false],
    ['DRAFT', 0, false],
  ] as const)('%s with amount %s → %s', (orderStatus, amount, expected) => {
    expect(isUncostedFinalized(order({ orderStatus, amount }))).toBe(expected);
  });
});

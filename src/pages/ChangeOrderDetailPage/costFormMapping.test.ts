import { describe, expect, it } from 'vitest';
import type { CostFormLine, CostFormValues } from '@/components/organisms';
import { changeOrder20 } from '@/mocks/fixtures/changeOrders';
import { changeOrder20Costs, saveChangeOrder20Costs } from '@/mocks/fixtures/costs';
import type { ChangeOrderCosts } from '@/types';
import { mergeDraft, toFormValues, toSaveRequest } from './costFormMapping';

// Unit tests of the mapping between the API costs (D7) and the form values (11.1, 11.4, 11.6).

/** Change Order 20 before anything is saved: both tasks without lines. */
const emptyCosts: ChangeOrderCosts = {
  changeOrderId: 20,
  amount: 0,
  tasks: [
    { taskId: 19, subtotal: 0, lines: [] },
    { taskId: 21, subtotal: 0, lines: [] },
  ],
};

/** The form values of changeOrder20Costs. */
const changeOrder20Form: CostFormValues = {
  tasks: [
    {
      taskId: 19,
      lines: [
        {
          lineId: 5,
          category: 'FOREMAN',
          description: '',
          quantity: '1',
          hours: '6',
          rate: '117.00',
        },
        { lineId: 6, category: 'LABOR', description: '', quantity: '2', hours: '6', rate: '85.00' },
        {
          lineId: 7,
          category: 'EQUIPMENT',
          description: 'Backhoe',
          quantity: '1',
          hours: '',
          rate: '300.00',
        },
      ],
    },
    {
      taskId: 21,
      lines: [
        {
          lineId: 8,
          category: 'FOREMAN',
          description: '',
          quantity: '1',
          hours: '4',
          rate: '117.00',
        },
        {
          lineId: 9,
          category: 'EQUIPMENT',
          description: 'Generator',
          quantity: '1',
          hours: '',
          rate: '292.00',
        },
      ],
    },
  ],
};

const formLine = (changes: Partial<CostFormLine>): CostFormLine => ({
  lineId: null,
  category: 'FOREMAN',
  description: '',
  quantity: '1',
  hours: '6',
  rate: '117',
  ...changes,
});

describe('toFormValues (11.1)', () => {
  it('spec "Reporte ya costeado": Change Order 20 costs become the form values, task by task', () => {
    expect(toFormValues(changeOrder20.tasks, changeOrder20Costs)).toEqual(changeOrder20Form);
  });

  it('spec "Reporte sin costos": tasks without costs get lines: []', () => {
    expect(toFormValues(changeOrder20.tasks, emptyCosts)).toEqual({
      tasks: [
        { taskId: 19, lines: [] },
        { taskId: 21, lines: [] },
      ],
    });
  });

  it('a task missing from the costs gets lines: [] (costs with no entry for task 21)', () => {
    const costs: ChangeOrderCosts = { ...changeOrder20Costs, tasks: [changeOrder20Costs.tasks[0]] };
    expect(toFormValues(changeOrder20.tasks, costs).tasks[1]).toEqual({ taskId: 21, lines: [] });
  });

  it("follows the order's task order and ignores costs of tasks that are not in the order", () => {
    const costs: ChangeOrderCosts = {
      ...changeOrder20Costs,
      tasks: [
        { taskId: 999, subtotal: 10, lines: [{ ...changeOrder20Costs.tasks[0].lines[0], id: 99 }] },
        changeOrder20Costs.tasks[1],
        changeOrder20Costs.tasks[0],
      ],
    };
    expect(toFormValues(changeOrder20.tasks, costs)).toEqual(changeOrder20Form);
  });

  it('rate 117 → "117.00", hours null → "", description null → "", decimals kept as typed text', () => {
    const costs: ChangeOrderCosts = {
      changeOrderId: 20,
      amount: 149.99,
      tasks: [
        {
          taskId: 19,
          subtotal: 149.99,
          lines: [
            {
              id: 1,
              category: 'LABOR',
              description: null,
              quantity: 3,
              hours: 1.5,
              rate: 33.33,
              total: 149.99,
            },
            {
              id: 2,
              category: 'DUMPSTER',
              description: '1/2 load',
              quantity: 1,
              hours: null,
              rate: 117,
              total: 117,
            },
          ],
        },
      ],
    };
    expect(toFormValues(changeOrder20.tasks, costs).tasks[0].lines).toEqual([
      { lineId: 1, category: 'LABOR', description: '', quantity: '3', hours: '1.5', rate: '33.33' },
      {
        lineId: 2,
        category: 'DUMPSTER',
        description: '1/2 load',
        quantity: '1',
        hours: '',
        rate: '117.00',
      },
    ]);
  });
});

describe('toSaveRequest (11.4)', () => {
  it('maps lineId → id, numbers as numbers, blank hours → null, blank description → null', () => {
    expect(
      toSaveRequest({
        tasks: [
          {
            taskId: 19,
            lines: [
              formLine({ lineId: 5, rate: '117' }),
              formLine({
                category: 'DUMPSTER',
                description: '1/2 load',
                hours: '',
                rate: '300.00',
              }),
            ],
          },
          { taskId: 21, lines: [] },
        ],
      }),
    ).toEqual({
      tasks: [
        {
          taskId: 19,
          lines: [
            { id: 5, category: 'FOREMAN', description: null, quantity: 1, hours: 6, rate: 117 },
            {
              id: null,
              category: 'DUMPSTER',
              description: '1/2 load',
              quantity: 1,
              hours: null,
              rate: 300,
            },
          ],
        },
        // Every task goes in the body, even one without lines.
        { taskId: 21, lines: [] },
      ],
    });
  });

  it('trims the description and turns a blank one into null', () => {
    const request = toSaveRequest({
      tasks: [
        {
          taskId: 19,
          lines: [formLine({ description: '  Night shift  ' }), formLine({ description: '   ' })],
        },
      ],
    });
    expect(request.tasks[0].lines.map((line) => line.description)).toEqual(['Night shift', null]);
  });

  it('blank hours with spaces → null; decimals such as "1.50" and " 3 " are parsed', () => {
    const [first, second] = toSaveRequest({
      tasks: [
        {
          taskId: 19,
          lines: [
            formLine({ quantity: ' 3 ', hours: '1.50', rate: '33.33' }),
            formLine({ hours: '   ', rate: '117.5' }),
          ],
        },
      ],
    }).tasks[0].lines;
    expect(first).toMatchObject({ quantity: 3, hours: 1.5, rate: 33.33 });
    expect(second).toMatchObject({ hours: null, rate: 117.5 });
  });

  it('never sends totals, subtotals or amount (D7)', () => {
    const request = toSaveRequest(changeOrder20Form);
    expect(Object.keys(request)).toEqual(['tasks']);
    for (const task of request.tasks) {
      expect(Object.keys(task).sort()).toEqual(['lines', 'taskId']);
      for (const line of task.lines) {
        expect(Object.keys(line).sort()).toEqual([
          'category',
          'description',
          'hours',
          'id',
          'quantity',
          'rate',
        ]);
      }
    }
  });

  it('the saved Change Order 20 round-trips: toSaveRequest(toFormValues(costs)) is the D7 PUT body', () => {
    const request = toSaveRequest(toFormValues(changeOrder20.tasks, changeOrder20Costs));
    // saveChangeOrder20Costs is the same body plus a new DUMPSTER line in task 19.
    expect(request).toEqual({
      tasks: [
        { taskId: 19, lines: saveChangeOrder20Costs.tasks[0].lines.slice(0, 3) },
        saveChangeOrder20Costs.tasks[1],
      ],
    });
  });

  it('throws on values that skipped the schema: a missing category', () => {
    expect(() =>
      toSaveRequest({ tasks: [{ taskId: 19, lines: [formLine({ category: '' })] }] }),
    ).toThrow(Error);
  });

  it.each([
    ['quantity', { quantity: 'abc' }],
    ['quantity', { quantity: '' }],
    ['hours', { hours: 'six' }],
    ['rate', { rate: '$117' }],
  ] as const)('throws on values that skipped the schema: an unreadable %s', (_field, changes) => {
    expect(() => toSaveRequest({ tasks: [{ taskId: 19, lines: [formLine(changes)] }] })).toThrow(
      Error,
    );
  });
});

describe('mergeDraft (11.6)', () => {
  const draftLine = formLine({ category: 'LABOR', quantity: '4', hours: '8', rate: '85' });

  it("uses the draft's lines for the tasks it has and keeps the base lines of the others", () => {
    const draft: CostFormValues = { tasks: [{ taskId: 19, lines: [draftLine] }] };
    expect(mergeDraft(changeOrder20Form, draft)).toEqual({
      tasks: [{ taskId: 19, lines: [draftLine] }, changeOrder20Form.tasks[1]],
    });
  });

  it('drops draft tasks that are no longer in the order and keeps the base task order', () => {
    const draft: CostFormValues = {
      tasks: [
        { taskId: 999, lines: [draftLine] },
        { taskId: 21, lines: [] },
        { taskId: 19, lines: [draftLine] },
      ],
    };
    expect(mergeDraft(changeOrder20Form, draft)).toEqual({
      tasks: [
        { taskId: 19, lines: [draftLine] },
        // An empty task in the draft means its lines were removed: it wins over the base.
        { taskId: 21, lines: [] },
      ],
    });
  });

  it('an empty draft leaves the base as it is', () => {
    expect(mergeDraft(changeOrder20Form, { tasks: [] })).toEqual(changeOrder20Form);
  });
});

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
  subtotal: 0,
  adjustmentPercent: 0,
  adjustmentLabel: null,
  adjustmentAmount: 0,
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
  adjustmentPercent: '',
  adjustmentLabel: '',
};

/** Form values without an adjustment (blank percent and name). */
const form = (tasks: CostFormValues['tasks']): CostFormValues => ({
  tasks,
  adjustmentPercent: '',
  adjustmentLabel: '',
});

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
      adjustmentPercent: '',
      adjustmentLabel: '',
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
      subtotal: 149.99,
      adjustmentPercent: 0,
      adjustmentLabel: null,
      adjustmentAmount: 0,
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
      toSaveRequest(
        form([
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
        ]),
      ),
    ).toEqual({
      adjustmentPercent: 0,
      adjustmentLabel: null,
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
    const request = toSaveRequest(
      form([
        {
          taskId: 19,
          lines: [formLine({ description: '  Night shift  ' }), formLine({ description: '   ' })],
        },
      ]),
    );
    expect(request.tasks[0].lines.map((line) => line.description)).toEqual(['Night shift', null]);
  });

  it('blank hours with spaces → null; decimals such as "1.50" and " 3 " are parsed', () => {
    const [first, second] = toSaveRequest(
      form([
        {
          taskId: 19,
          lines: [
            formLine({ quantity: ' 3 ', hours: '1.50', rate: '33.33' }),
            formLine({ hours: '   ', rate: '117.5' }),
          ],
        },
      ]),
    ).tasks[0].lines;
    expect(first).toMatchObject({ quantity: 3, hours: 1.5, rate: 33.33 });
    expect(second).toMatchObject({ hours: null, rate: 117.5 });
  });

  it('never sends totals, subtotals or amount (D7)', () => {
    const request = toSaveRequest(changeOrder20Form);
    // The adjustment travels as its percent and name only: never its amount or the order totals.
    expect(Object.keys(request).sort()).toEqual(['adjustmentLabel', 'adjustmentPercent', 'tasks']);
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
      adjustmentPercent: 0,
      adjustmentLabel: null,
      tasks: [
        { taskId: 19, lines: saveChangeOrder20Costs.tasks[0].lines.slice(0, 3) },
        saveChangeOrder20Costs.tasks[1],
      ],
    });
  });

  it('throws on values that skipped the schema: a missing category', () => {
    expect(() =>
      toSaveRequest(form([{ taskId: 19, lines: [formLine({ category: '' })] }])),
    ).toThrow(Error);
  });

  it.each([
    ['quantity', { quantity: 'abc' }],
    ['quantity', { quantity: '' }],
    ['hours', { hours: 'six' }],
    ['rate', { rate: '$117' }],
  ] as const)('throws on values that skipped the schema: an unreadable %s', (_field, changes) => {
    expect(() => toSaveRequest(form([{ taskId: 19, lines: [formLine(changes)] }]))).toThrow(Error);
  });
});

describe('mergeDraft (11.6)', () => {
  const draftLine = formLine({ category: 'LABOR', quantity: '4', hours: '8', rate: '85' });

  it("uses the draft's lines for the tasks it has and keeps the base lines of the others", () => {
    const draft: CostFormValues = form([{ taskId: 19, lines: [draftLine] }]);
    expect(mergeDraft(changeOrder20Form, draft)).toEqual({
      tasks: [{ taskId: 19, lines: [draftLine] }, changeOrder20Form.tasks[1]],
      adjustmentPercent: '',
      adjustmentLabel: '',
    });
  });

  it('drops draft tasks that are no longer in the order and keeps the base task order', () => {
    const draft: CostFormValues = form([
      { taskId: 999, lines: [draftLine] },
      { taskId: 21, lines: [] },
      { taskId: 19, lines: [draftLine] },
    ]);
    expect(mergeDraft(changeOrder20Form, draft)).toEqual({
      tasks: [
        { taskId: 19, lines: [draftLine] },
        // An empty task in the draft means its lines were removed: it wins over the base.
        { taskId: 21, lines: [] },
      ],
      adjustmentPercent: '',
      adjustmentLabel: '',
    });
  });

  it('an empty draft leaves the base as it is', () => {
    expect(mergeDraft(changeOrder20Form, form([]))).toEqual(changeOrder20Form);
  });
});

describe('adjustment mapping (17.1)', () => {
  /** Change Order 20 saved with 5 % "Taxes" (D7 contract example). */
  const taxedCosts: ChangeOrderCosts = {
    ...changeOrder20Costs,
    subtotal: 2782,
    adjustmentPercent: 5,
    adjustmentLabel: 'Taxes',
    adjustmentAmount: 139.1,
    amount: 2921.1,
  };

  it('toFormValues reads 5 / "Taxes" as "5" / "Taxes"', () => {
    const values = toFormValues(changeOrder20.tasks, taxedCosts);
    expect(values.adjustmentPercent).toBe('5');
    expect(values.adjustmentLabel).toBe('Taxes');
  });

  it('toFormValues keeps decimals: 8.25 → "8.25"', () => {
    const values = toFormValues(changeOrder20.tasks, {
      ...taxedCosts,
      adjustmentPercent: 8.25,
    });
    expect(values.adjustmentPercent).toBe('8.25');
  });

  it('toFormValues reads 0 % and a null name as blank fields (no adjustment)', () => {
    const values = toFormValues(changeOrder20.tasks, changeOrder20Costs);
    expect(values.adjustmentPercent).toBe('');
    expect(values.adjustmentLabel).toBe('');
  });

  it("a GET without the adjustment fields (backend not updated yet) gives '' / ''", () => {
    // The backend of today answers without subtotal / adjustment*: read defensively.
    const legacy = {
      changeOrderId: 20,
      amount: 2782,
      tasks: changeOrder20Costs.tasks,
    } as unknown as ChangeOrderCosts;
    const values = toFormValues(changeOrder20.tasks, legacy);
    expect(values.adjustmentPercent).toBe('');
    expect(values.adjustmentLabel).toBe('');
    expect(values.tasks).toEqual(changeOrder20Form.tasks);
  });

  it('5 / "Taxes" round-trips: toSaveRequest(toFormValues(costs)) sends 5 and "Taxes"', () => {
    const request = toSaveRequest(toFormValues(changeOrder20.tasks, taxedCosts));
    expect(request.adjustmentPercent).toBe(5);
    expect(request.adjustmentLabel).toBe('Taxes');
    // Read back from a response with what was sent, the form values are the same.
    const response: ChangeOrderCosts = {
      ...taxedCosts,
      adjustmentPercent: request.adjustmentPercent,
      adjustmentLabel: request.adjustmentLabel,
    };
    expect(toFormValues(changeOrder20.tasks, response)).toEqual(
      toFormValues(changeOrder20.tasks, taxedCosts),
    );
  });

  it('toSaveRequest sends the percent as a number and the trimmed name', () => {
    const request = toSaveRequest({
      ...changeOrder20Form,
      adjustmentPercent: ' 8.25 ',
      adjustmentLabel: '  Sales tax  ',
    });
    expect(request.adjustmentPercent).toBe(8.25);
    expect(request.adjustmentLabel).toBe('Sales tax');
  });

  it.each([
    ['blank', '', 'Taxes'],
    ['"0"', '0', 'Taxes'],
    ['"0.00"', '0.00', ''],
  ])('0 %% (%s) sends adjustmentPercent: 0 and adjustmentLabel: null', (_case, percent, label) => {
    const request = toSaveRequest({
      ...changeOrder20Form,
      adjustmentPercent: percent,
      adjustmentLabel: label,
    });
    expect(request.adjustmentPercent).toBe(0);
    expect(request.adjustmentLabel).toBeNull();
  });

  it('mergeDraft: an old draft without the adjustment keeps the adjustment of base', () => {
    const base: CostFormValues = {
      ...changeOrder20Form,
      adjustmentPercent: '5',
      adjustmentLabel: 'Taxes',
    };
    const draftLine = formLine({ category: 'LABOR', quantity: '4', hours: '8', rate: '85' });
    // Saved before group 17: only tasks.
    const oldDraft = { tasks: [{ taskId: 19, lines: [draftLine] }] };
    expect(mergeDraft(base, oldDraft)).toEqual({
      tasks: [{ taskId: 19, lines: [draftLine] }, changeOrder20Form.tasks[1]],
      adjustmentPercent: '5',
      adjustmentLabel: 'Taxes',
    });
  });

  it("mergeDraft: a draft with the adjustment wins over base's, even when it was cleared", () => {
    const base: CostFormValues = {
      ...changeOrder20Form,
      adjustmentPercent: '5',
      adjustmentLabel: 'Taxes',
    };
    expect(
      mergeDraft(base, { tasks: [], adjustmentPercent: '8.25', adjustmentLabel: 'Sales tax' }),
    ).toMatchObject({ adjustmentPercent: '8.25', adjustmentLabel: 'Sales tax' });
    expect(
      mergeDraft(base, { tasks: [], adjustmentPercent: '', adjustmentLabel: '' }),
    ).toMatchObject({ adjustmentPercent: '', adjustmentLabel: '' });
  });
});

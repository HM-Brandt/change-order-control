import { describe, expect, it } from 'vitest';
import { lineTotal, sumTotals } from '@/lib/money';
import { changeOrder20, changeOrders } from '@/mocks/fixtures/changeOrders';
import { changeOrder20Costs, saveChangeOrder20Costs } from '@/mocks/fixtures/costs';
import { employees } from '@/mocks/fixtures/employees';
import { jobs } from '@/mocks/fixtures/jobs';
import {
  COST_CATEGORIES,
  type ChangeOrderResponseDTO,
  type ChangeOrderTask,
  type CostLineInput,
} from '@/types';

// The @ts-expect-error lines below are the compile-time checks of 2.1: `pnpm exec tsc -b` fails if any of
// them stops being a type error. The objects are only built, never asserted at runtime.
describe('types (compile-time contracts)', () => {
  it('rejects a cost category outside the 7 of the spec', () => {
    const line: CostLineInput = {
      id: null,
      // @ts-expect-error 'FOO' is not a CostCategory
      category: 'FOO',
      description: null,
      quantity: 1,
      hours: null,
      rate: 1,
    };
    expect(line.id).toBeNull();
  });

  it('requires tasks on ChangeOrderResponseDTO', () => {
    // @ts-expect-error `tasks` is missing
    const order: ChangeOrderResponseDTO = {
      id: 1,
      jobId: 7,
      employeeId: 15,
      orderDate: '2026-06-04',
      orderNumber: 0,
      amount: 0,
      orderStatus: 'FINALIZED',
      createdBy: 'manager@example.com',
      createdAt: '2026-05-21T16:42:47',
      signatures: [],
    };
    expect(order.id).toBe(1);
  });

  it('rejects numeric comments on ChangeOrderTask', () => {
    const task: ChangeOrderTask = {
      id: 1,
      taskName: 'Task',
      taskDescription: null,
      foreman: 0,
      labor: 0,
      other: 0,
      totalHours: 0,
      // @ts-expect-error comments is string | null
      comments: 123,
      equipmentComments: null,
      toolComments: null,
      dumpsterComments: null,
      equipments: [],
      tools: [],
      dumpsters: [],
    };
    expect(task.id).toBe(1);
  });

  it('accepts statuses and signature roles outside the known ones (open unions)', () => {
    const order: Pick<ChangeOrderResponseDTO, 'orderStatus' | 'signatures'> = {
      orderStatus: 'VOID',
      signatures: [{ id: 1, signatureRole: 'WITNESS', filePath: null, signatureName: 'Jamie Fox' }],
    };
    expect(order.orderStatus).toBe('VOID');
    expect(order.signatures[0].signatureRole).toBe('WITNESS');
  });
});

describe('COST_CATEGORIES', () => {
  it('is exactly the 7 categories of the spec, in order', () => {
    expect(COST_CATEGORIES).toEqual([
      'FOREMAN',
      'LABOR',
      'EQUIPMENT',
      'TOOL',
      'DUMPSTER',
      'MATERIAL',
      'OTHER',
    ]);
  });
});

describe('fixtures', () => {
  it('keeps the real Change Order 20 (job 7, manager 15, tasks 19 and 21)', () => {
    expect(changeOrder20.id).toBe(20);
    expect(changeOrder20.jobId).toBe(7);
    expect(changeOrder20.employeeId).toBe(15);
    expect(changeOrder20.orderDate).toBe('2026-06-04');
    expect(changeOrder20.orderStatus).toBe('FINALIZED');
    expect(changeOrder20.tasks.map((task) => task.id)).toEqual([19, 21]);
    for (const task of changeOrder20.tasks) {
      expect(task.equipments.map((equipment) => equipment.equipmentName)).toEqual([
        'Generator',
        'Backhoe',
      ]);
    }
    expect(changeOrder20.tasks[0].comments).toBe('');
    expect(changeOrder20.tasks[1].equipmentComments).toBeNull();
  });

  it('includes a DRAFT order and an order with tools, dumpsters and signatures', () => {
    expect(changeOrders.some((order) => order.orderStatus === 'DRAFT')).toBe(true);
    expect(
      changeOrders.some(
        (order) =>
          order.signatures.length > 0 &&
          order.tasks.some((task) => task.tools.length > 0 && task.dumpsters.length > 0),
      ),
    ).toBe(true);
  });

  it('is anonymized', () => {
    for (const order of changeOrders) {
      expect(order.createdBy).toBe('manager@example.com');
      for (const signature of order.signatures) {
        expect(signature.filePath).toBe(`https://example.com/signatures/${signature.id}.png`);
      }
    }
  });

  it('has a job and an employee for every order except job 8 (the "Unknown job" case)', () => {
    const jobIds = new Set(jobs.map((job) => job.jobsId));
    const employeeIds = new Set(employees.map((employee) => employee.employeesId));
    const missingJobs = new Set(
      changeOrders.map((order) => order.jobId).filter((id) => !jobIds.has(id)),
    );
    expect([...missingJobs]).toEqual([8]);
    expect(changeOrders.every((order) => employeeIds.has(order.employeeId))).toBe(true);
    expect(jobs.find((job) => job.jobsId === 7)?.number).toBe('2408');
    expect(jobs.some((job) => job.address === null)).toBe(true);
    expect(employees.some((employee) => employee.status === 'Terminated')).toBe(true);
  });
});

describe('costs fixture (D7) is consistent with money.ts', () => {
  it('each line total is quantity × (hours ?? 1) × rate', () => {
    for (const task of changeOrder20Costs.tasks) {
      for (const line of task.lines) {
        expect(lineTotal(line).eq(line.total), `line ${line.id}`).toBe(true);
      }
    }
  });

  it('each subtotal is the sum of its lines, and amount is the sum of the subtotals', () => {
    const subtotals = changeOrder20Costs.tasks.map((task) => {
      const sum = sumTotals(task.lines.map((line) => line.total));
      expect(sum.eq(task.subtotal), `task ${task.taskId}`).toBe(true);
      return sum;
    });
    expect(subtotals.map((sum) => sum.toFixed(2))).toEqual(['2022.00', '760.00']);
    const amount = sumTotals(subtotals);
    expect(amount.toFixed(2)).toBe('2782.00');
    expect(amount.eq(changeOrder20Costs.amount)).toBe(true);
  });

  it('covers the tasks of Change Order 20', () => {
    expect(changeOrder20Costs.changeOrderId).toBe(changeOrder20.id);
    expect(changeOrder20Costs.tasks.map((task) => task.taskId)).toEqual(
      changeOrder20.tasks.map((task) => task.id),
    );
  });

  it('the PUT body has a new DUMPSTER line without hours and sends no totals', () => {
    const lines = saveChangeOrder20Costs.tasks.flatMap((task) => task.lines);
    const newLine = lines.find((line) => line.id === null);
    expect(newLine).toEqual({
      id: null,
      category: 'DUMPSTER',
      description: '1/2 load',
      quantity: 1,
      hours: null,
      rate: 300,
    });
    expect(lines.every((line) => !('total' in line))).toBe(true);
  });
});

import type Big from 'big.js';
import { lineTotal, sumTotals } from '@/lib/money';
import type {
  ChangeOrderCosts,
  ChangeOrderResponseDTO,
  CostLine,
  SaveCostsRequest,
  TaskCosts,
} from '@/types';

/** In-memory state of the `/costs` mock (D8). One instance per worker or per test. */
export interface CostsStore {
  get(changeOrderId: number): ChangeOrderCosts | undefined;
  /** Replaces every line of the order. `body` must already be validated (`validateCosts`). */
  save(order: ChangeOrderResponseDTO, body: SaveCostsRequest): ChangeOrderCosts;
  /** `amount` of the saved costs, or `undefined` if the order has none saved. */
  storedAmount(changeOrderId: number): number | undefined;
  reset(): void;
}

const toMoney = (value: Big): number => Number(value.toFixed(2));

export function createCostsStore(): CostsStore {
  const costsByOrder = new Map<number, ChangeOrderCosts>();
  let nextLineId = 1;

  /** Moves `nextLineId` past every id the body already carries, so new lines never reuse one. */
  function reserveExistingIds(body: SaveCostsRequest): void {
    for (const task of body.tasks) {
      for (const line of task.lines) {
        if (line.id !== null) nextLineId = Math.max(nextLineId, line.id + 1);
      }
    }
  }

  return {
    get(changeOrderId) {
      const costs = costsByOrder.get(changeOrderId);
      return costs && structuredClone(costs);
    },

    save(order, body) {
      // Like the backend (D7): totals, subtotals and amount are recalculated here; the client
      // never sends them, and any it sends are ignored.
      reserveExistingIds(body);
      const tasks: TaskCosts[] = order.tasks.map((task) => {
        const input = body.tasks.find((candidate) => candidate.taskId === task.id);
        const lines: CostLine[] = (input?.lines ?? []).map((line) => ({
          id: line.id ?? nextLineId++,
          category: line.category,
          description: line.description,
          quantity: line.quantity,
          hours: line.hours,
          rate: line.rate,
          total: toMoney(lineTotal(line)),
        }));
        return {
          taskId: task.id,
          subtotal: toMoney(sumTotals(lines.map((line) => line.total))),
          lines,
        };
      });
      const costs: ChangeOrderCosts = {
        changeOrderId: order.id,
        amount: toMoney(sumTotals(tasks.map((task) => task.subtotal))),
        tasks,
      };
      costsByOrder.set(order.id, costs);
      return structuredClone(costs);
    },

    storedAmount(changeOrderId) {
      return costsByOrder.get(changeOrderId)?.amount;
    },

    reset() {
      costsByOrder.clear();
      nextLineId = 1;
    },
  };
}

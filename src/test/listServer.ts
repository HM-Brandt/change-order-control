import type { HttpHandler } from 'msw';
import { apiUrls, createCostsStore, createFixtureApiHandlers, type CostsStore } from '@/mocks';
import type { ChangeOrderCosts, ChangeOrderResponseDTO, SaveCostsRequest } from '@/types';

// MSW handlers for the integration tests: the fixture API of src/mocks/handlers/fixtureApi.ts
// (list queries, an expanded job's reports, one order and its costs), which the browser
// "mock API" mode used by the e2e tests shares.

export { buildFakePdf, errorResponse, pdfBatchUrl, pdfUrl } from '@/mocks';

export const listUrls = apiUrls;

/** The URL of one order, for per-test overrides that must not catch `/change-order/all`. */
export function changeOrderUrl(id: number | string): string {
  return `*/api/v2/job-management/change-order/${id}`;
}

/** The URL of one order's costs (`GET` and `PUT`), for per-test overrides. */
export function costsUrl(id: number | string): string {
  return `*/api/v2/job-management/change-order/${id}/costs`;
}

/**
 * Saves `costs` (a `ChangeOrderCosts` such as `changeOrder20Costs`) in `store` as if they had been
 * PUT, so the next `GET .../costs` answers them and the reads overlay their amount.
 */
export function seedCosts(
  store: CostsStore,
  order: ChangeOrderResponseDTO,
  costs: ChangeOrderCosts,
): void {
  const body: SaveCostsRequest = {
    adjustmentPercent: costs.adjustmentPercent,
    adjustmentLabel: costs.adjustmentLabel,
    tasks: costs.tasks.map((task) => ({
      taskId: task.taskId,
      lines: task.lines.map((line) => ({
        id: line.id,
        category: line.category,
        description: line.description,
        quantity: line.quantity,
        hours: line.hours,
        rate: line.rate,
      })),
    })),
  };
  store.save(order, body);
}

/** The fixture API handlers. `store` holds the saved costs: pass a fresh one per test (the default is a new one). */
export function listHandlers(store: CostsStore = createCostsStore()): HttpHandler[] {
  return createFixtureApiHandlers(store);
}

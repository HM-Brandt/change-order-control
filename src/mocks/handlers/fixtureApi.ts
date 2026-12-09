import { http, HttpResponse, type HttpHandler, type JsonBodyType } from 'msw';
import type { CostsStore } from '../costsStore';
import { changeOrders } from '../fixtures/changeOrders';
import { employees } from '../fixtures/employees';
import { jobs } from '../fixtures/jobs';
import { applyStoredAmounts, createCostsHandlers, type LoadOrder } from './costs';

// The whole data API answered with the fixtures (D14): the integration tests (src/test/listServer.ts)
// and the browser "mock API" mode used by the e2e tests (VITE_MOCK_API). `*` matches any origin, so
// they work with VITE_GATEWAY_URL / VITE_JOB_MANAGEMENT_URL set or empty.

export const apiUrls = {
  jobs: '*/api/v1/job',
  employees: '*/api/v1/employee',
  all: '*/api/v2/job-management/change-order/all',
  byJob: '*/api/v2/job-management/change-order/job/:jobId',
  /** One order (detail page). Also matches `/change-order/all`: see `createFixtureApiHandlers`. */
  changeOrder: '*/api/v2/job-management/change-order/:id',
} as const;

/** An `ApiErrorBody` response with that status. */
export function errorResponse(status: number, message = 'Service unavailable') {
  return HttpResponse.json({ message, status, timestamp: '2026-12-07T10:00:00Z' }, { status });
}

/** The order of the fixture with that id, for the costs mock (its status and tasks). */
export const loadFixtureOrder: LoadOrder = (id) =>
  Promise.resolve(changeOrders.find((order) => order.id === id) ?? null);

/**
 * Jobs, employees, change orders and costs with the fixtures; `/job/:jobId` answers that job's
 * orders and `/:id` the order with that id, or a 404 when the fixture has none. The costs handlers
 * go first and `/:id` last, so `/:id/costs` and `/all` keep their own handlers. `store` holds the
 * saved costs, and the change-order reads overlay its saved `amount`.
 */
export function createFixtureApiHandlers(store: CostsStore): HttpHandler[] {
  return [
    ...createCostsHandlers({ store, loadOrder: loadFixtureOrder }),
    http.get(apiUrls.jobs, () => HttpResponse.json(jobs as JsonBodyType)),
    http.get(apiUrls.employees, () => HttpResponse.json(employees as JsonBodyType)),
    http.get(apiUrls.all, () =>
      HttpResponse.json(applyStoredAmounts(changeOrders, store) as JsonBodyType),
    ),
    http.get(apiUrls.byJob, ({ params }) =>
      HttpResponse.json(
        applyStoredAmounts(
          changeOrders.filter((order) => order.jobId === Number(params.jobId)),
          store,
        ) as JsonBodyType,
      ),
    ),
    http.get(apiUrls.changeOrder, ({ params }) => {
      const order = changeOrders.find((item) => String(item.id) === params.id);
      return order
        ? HttpResponse.json(applyStoredAmounts([order], store)[0] as JsonBodyType)
        : errorResponse(404, `Change order ${String(params.id)} not found`);
    }),
  ];
}

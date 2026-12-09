import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ApiError } from '@/api';
import { changeOrder20, changeOrders } from '@/mocks/fixtures/changeOrders';
import { changeOrder20Costs, saveChangeOrder20Costs } from '@/mocks/fixtures/costs';
import { employees } from '@/mocks/fixtures/employees';
import { jobs } from '@/mocks/fixtures/jobs';
import {
  getChangeOrder,
  getChangeOrderSummary,
  getChangeOrdersByJob,
  getCosts,
  getEmployees,
  getJobs,
  saveCosts,
} from './repositories';

const CHANGE_ORDER = '*/api/v2/job-management/change-order';

// Any request without a handler fails the test: a wrong URL never goes unnoticed.
const server = setupServer();

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

/** Records method and pathname of every request the handlers answer. */
function recorder() {
  const seen: string[] = [];
  const record = (request: Request) => {
    seen.push(`${request.method} ${new URL(request.url).pathname}`);
  };
  return { seen, record };
}

describe('repositories (4.1, D4)', () => {
  it('getJobs calls gateway GET /api/v1/job and returns the jobs', async () => {
    const { seen, record } = recorder();
    server.use(
      http.get('*/api/v1/job', ({ request }) => {
        record(request);
        return HttpResponse.json(jobs);
      }),
    );

    await expect(getJobs()).resolves.toEqual(jobs);
    expect(seen).toEqual(['GET /api/v1/job']);
  });

  it('getEmployees calls gateway GET /api/v1/employee and returns the employees', async () => {
    const { seen, record } = recorder();
    server.use(
      http.get('*/api/v1/employee', ({ request }) => {
        record(request);
        return HttpResponse.json(employees);
      }),
    );

    await expect(getEmployees()).resolves.toEqual(employees);
    expect(seen).toEqual(['GET /api/v1/employee']);
  });

  it('getChangeOrderSummary calls /change-order/all and reduces it by job', async () => {
    const { seen, record } = recorder();
    server.use(
      http.get(`${CHANGE_ORDER}/all`, ({ request }) => {
        record(request);
        return HttpResponse.json(changeOrders);
      }),
    );

    await expect(getChangeOrderSummary()).resolves.toEqual([
      { jobId: 7, total: 18, uncostedFinalized: 15 },
      { jobId: 8, total: 1, uncostedFinalized: 0 },
    ]);
    expect(seen).toEqual(['GET /api/v2/job-management/change-order/all']);
  });

  it('getChangeOrdersByJob calls /change-order/job/{jobId}', async () => {
    const { seen, record } = recorder();
    const job7 = changeOrders.filter((order) => order.jobId === 7);
    server.use(
      http.get(`${CHANGE_ORDER}/job/:jobId`, ({ request }) => {
        record(request);
        return HttpResponse.json(job7);
      }),
    );

    await expect(getChangeOrdersByJob(7)).resolves.toEqual(job7);
    expect(seen).toEqual(['GET /api/v2/job-management/change-order/job/7']);
  });

  it('getChangeOrder calls /change-order/{id}', async () => {
    const { seen, record } = recorder();
    server.use(
      http.get(`${CHANGE_ORDER}/:id`, ({ request }) => {
        record(request);
        return HttpResponse.json(changeOrder20);
      }),
    );

    await expect(getChangeOrder(20)).resolves.toEqual(changeOrder20);
    expect(seen).toEqual(['GET /api/v2/job-management/change-order/20']);
  });

  it('getChangeOrder with a missing order rejects with ApiError status 404', async () => {
    server.use(
      http.get(`${CHANGE_ORDER}/:id`, () =>
        HttpResponse.json(
          { message: 'Change order not found', status: 404, timestamp: '2026-12-02T10:00:00Z' },
          { status: 404 },
        ),
      ),
    );

    const error = await getChangeOrder(999).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect((error as ApiError).message).toBe('Change order not found');
  });

  it('getCosts calls GET /change-order/{id}/costs', async () => {
    const { seen, record } = recorder();
    server.use(
      http.get(`${CHANGE_ORDER}/:id/costs`, ({ request }) => {
        record(request);
        return HttpResponse.json(changeOrder20Costs);
      }),
    );

    await expect(getCosts(20)).resolves.toEqual(changeOrder20Costs);
    expect(seen).toEqual(['GET /api/v2/job-management/change-order/20/costs']);
  });

  it('saveCosts sends PUT /change-order/{id}/costs with the body and returns the response', async () => {
    const { seen, record } = recorder();
    const bodies: unknown[] = [];
    server.use(
      http.put(`${CHANGE_ORDER}/:id/costs`, async ({ request }) => {
        record(request);
        bodies.push(await request.json());
        return HttpResponse.json(changeOrder20Costs);
      }),
    );

    await expect(saveCosts(20, saveChangeOrder20Costs)).resolves.toEqual(changeOrder20Costs);
    expect(seen).toEqual(['PUT /api/v2/job-management/change-order/20/costs']);
    expect(bodies).toEqual([saveChangeOrder20Costs]);
  });
});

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
  getChangeOrderPdf,
  getChangeOrdersPdf,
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

describe('PDF repositories (16.1, D16)', () => {
  const REPORTS = '*/api/v2/job-management/reports/change-orders';
  const pdfBody = () => new TextEncoder().encode('%PDF-1.4\n%%EOF').buffer;

  it('getChangeOrderPdf calls GET /reports/change-orders/{id}/pdf with the job and manager as query params and resolves a PDF Blob', async () => {
    const seen: string[] = [];
    server.use(
      http.get(`${REPORTS}/:id/pdf`, ({ request }) => {
        const url = new URL(request.url);
        seen.push(`${request.method} ${url.pathname}?${url.searchParams.toString()}`);
        return HttpResponse.arrayBuffer(pdfBody(), {
          headers: { 'Content-Type': 'application/pdf' },
        });
      }),
    );

    const blob = await getChangeOrderPdf({
      changeOrderId: 20,
      jobNumber: '2408',
      jobName: 'Riverside Warehouse',
      employeeName: 'Glen Harper',
    });

    expect(seen).toEqual([
      'GET /api/v2/job-management/reports/change-orders/20/pdf?jobNumber=2408&jobName=Riverside+Warehouse&employeeName=Glen+Harper',
    ]);
    expect(blob.type).toBe('application/pdf');
    expect(await blob.text()).toBe('%PDF-1.4\n%%EOF');
  });

  it('getChangeOrderPdf sends no query param for the fields it lacks', async () => {
    const queries: string[] = [];
    server.use(
      http.get(`${REPORTS}/:id/pdf`, ({ request }) => {
        queries.push(new URL(request.url).search);
        return HttpResponse.arrayBuffer(pdfBody(), {
          headers: { 'Content-Type': 'application/pdf' },
        });
      }),
    );

    await getChangeOrderPdf({ changeOrderId: 7, employeeName: 'Harley Stone' });
    await getChangeOrderPdf({ changeOrderId: 7 });

    expect(queries).toEqual(['?employeeName=Harley+Stone', '']);
  });

  it('a PDF answered with another content type still resolves a Blob of type application/pdf', async () => {
    server.use(
      http.get(`${REPORTS}/:id/pdf`, () =>
        HttpResponse.arrayBuffer(pdfBody(), {
          headers: { 'Content-Type': 'application/octet-stream' },
        }),
      ),
    );

    const blob = await getChangeOrderPdf({ changeOrderId: 20 });

    expect(blob.type).toBe('application/pdf');
    expect(await blob.text()).toBe('%PDF-1.4\n%%EOF');
  });

  it('getChangeOrderPdf with a missing order rejects with ApiError 404 and the server message', async () => {
    server.use(
      http.get(`${REPORTS}/:id/pdf`, () =>
        HttpResponse.json(
          { message: 'Change order not found with id: 999', status: 404, timestamp: 'x' },
          { status: 404 },
        ),
      ),
    );

    const error = await getChangeOrderPdf({ changeOrderId: 999 }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect((error as ApiError).message).toBe('Change order not found with id: 999');
  });

  it('getChangeOrdersPdf sends POST /reports/change-orders/pdf with the bare array of items (D16) and resolves a PDF Blob', async () => {
    const seen: string[] = [];
    const bodies: unknown[] = [];
    server.use(
      http.post(`${REPORTS}/pdf`, async ({ request }) => {
        seen.push(`${request.method} ${new URL(request.url).pathname}`);
        bodies.push(await request.json());
        return HttpResponse.arrayBuffer(pdfBody(), {
          headers: { 'Content-Type': 'application/pdf' },
        });
      }),
    );
    const items = [
      { changeOrderId: 21, jobNumber: '2408', jobName: 'Riverside Warehouse' },
      { changeOrderId: 20, jobNumber: '2408', jobName: 'Riverside Warehouse' },
    ];

    const blob = await getChangeOrdersPdf(items);

    expect(seen).toEqual(['POST /api/v2/job-management/reports/change-orders/pdf']);
    expect(bodies).toEqual([items]);
    expect(Array.isArray(bodies[0])).toBe(true);
    expect(blob.type).toBe('application/pdf');
  });
});

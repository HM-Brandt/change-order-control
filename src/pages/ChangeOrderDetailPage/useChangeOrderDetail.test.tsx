import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { delay, http, HttpResponse, type JsonBodyType } from 'msw';
import { setupServer } from 'msw/node';
import type { ReactNode } from 'react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { useChangeOrder, useEmployees, useJobs } from '@/data';
import { queryKeys } from '@/data/queryKeys';
import { changeOrder20 } from '@/mocks/fixtures/changeOrders';
import { employees } from '@/mocks/fixtures/employees';
import { job2408, jobs } from '@/mocks/fixtures/jobs';
import { changeOrderUrl, errorResponse, listUrls } from '@/test/listServer';
import type { ChangeOrderResponseDTO } from '@/types';
import { useChangeOrderDetail, type ChangeOrderDetail } from './useChangeOrderDetail';

// useChangeOrderDetail (plan 10, 10.1): joins the order with the jobs and employees catalogs and
// reduces the three queries to loading / not-found / error / success. MSW with the real fixtures.

type Endpoint = 'order' | 'jobs' | 'employees';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

let queryClient: QueryClient;
let hits: Record<Endpoint, number>;
/** Every path requested under /change-order/, to prove a request was (not) made. */
let orderPaths: string[];
/** How each endpoint answers the next request: `ok`, or an HTTP error status. */
let answer: Record<Endpoint, 'ok' | 404 | 500>;
let order: ChangeOrderResponseDTO;

function respond(endpoint: Endpoint, data: () => JsonBodyType) {
  return async () => {
    hits[endpoint] += 1;
    await delay(10);
    const mode = answer[endpoint];
    if (mode !== 'ok') return errorResponse(mode, `${endpoint} failed`);
    return HttpResponse.json(data());
  };
}

server.events.on('request:start', ({ request }) => {
  const path = new URL(request.url).pathname;
  if (path.includes('/change-order/')) orderPaths.push(path);
});

beforeEach(() => {
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  hits = { order: 0, jobs: 0, employees: 0 };
  orderPaths = [];
  answer = { order: 'ok', jobs: 'ok', employees: 'ok' };
  order = changeOrder20;
  server.use(
    http.get(
      changeOrderUrl(20),
      respond('order', () => order as JsonBodyType),
    ),
    http.get(
      listUrls.jobs,
      respond('jobs', () => jobs as JsonBodyType),
    ),
    http.get(
      listUrls.employees,
      respond('employees', () => employees as JsonBodyType),
    ),
  );
});

afterEach(() => {
  queryClient.clear();
});

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

function renderDetail(id: number | null = 20) {
  return renderHook(() => useChangeOrderDetail(id), { wrapper });
}

function expectSuccess(
  detail: ChangeOrderDetail,
): asserts detail is Extract<ChangeOrderDetail, { status: 'success' }> {
  expect(detail.status).toBe('success');
}

function expectError(
  detail: ChangeOrderDetail,
): asserts detail is Extract<ChangeOrderDetail, { status: 'error' }> {
  expect(detail.status).toBe('error');
}

describe('useChangeOrderDetail (10.1)', () => {
  it('is loading, then success with Change Order 20, job 7 and manager 15 (Glen Harper)', async () => {
    const { result } = renderDetail();

    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current.status).toBe('success'));

    const detail = result.current;
    expectSuccess(detail);
    expect(detail.changeOrder).toEqual(changeOrder20);
    expect(detail.job).toEqual(job2408);
    expect(detail.managerName).toBe('Glen Harper');
    expect(detail.managerUnknown).toBe(false);
    expect(hits).toEqual({ order: 1, jobs: 1, employees: 1 });
  });

  it('id null is not-found and sends no request to /change-order/', async () => {
    const { result } = renderDetail(null);

    expect(result.current.status).toBe('not-found');
    // The catalogs still load (they are shared with the list); the order is never requested.
    await waitFor(() => expect(hits.jobs).toBe(1));
    await waitFor(() => expect(hits.employees).toBe(1));
    expect(result.current.status).toBe('not-found');
    expect(hits.order).toBe(0);
    expect(orderPaths).toEqual([]);
  });

  it('a 404 of the order is not-found', async () => {
    answer.order = 404;
    const { result } = renderDetail();

    await waitFor(() => expect(result.current.status).toBe('not-found'));
    expect(hits.order).toBe(1);
  });

  it('a 404 of the order is not-found even while the catalogs are still loading', async () => {
    answer.order = 404;
    server.use(
      http.get(listUrls.jobs, async () => {
        hits.jobs += 1;
        await delay('infinite');
        return HttpResponse.json([]);
      }),
    );
    const { result } = renderDetail();

    await waitFor(() => expect(result.current.status).toBe('not-found'));
  });

  it('a 500 of the order is error; retry asks only the order again and recovers', async () => {
    answer.order = 500;
    const { result } = renderDetail();

    await waitFor(() => expect(result.current.status).toBe('error'));
    await waitFor(() => expect(hits).toEqual({ order: 1, jobs: 1, employees: 1 }));

    answer.order = 'ok';
    const detail = result.current;
    expectError(detail);
    act(() => {
      detail.retry();
    });

    await waitFor(() => expect(result.current.status).toBe('success'));
    expect(hits).toEqual({ order: 2, jobs: 1, employees: 1 });
  });

  it.each<Exclude<Endpoint, 'order'>>(['jobs', 'employees'])(
    'a failed %s catalog is error; retry asks only that catalog again',
    async (endpoint) => {
      answer[endpoint] = 500;
      const { result } = renderDetail();

      await waitFor(() => expect(result.current.status).toBe('error'));
      await waitFor(() => expect(hits).toEqual({ order: 1, jobs: 1, employees: 1 }));

      answer[endpoint] = 'ok';
      const detail = result.current;
      expectError(detail);
      act(() => {
        detail.retry();
      });

      await waitFor(() => expect(result.current.status).toBe('success'));
      expect(hits).toEqual({ order: 1, jobs: 1, employees: 1, [endpoint]: 2 });
    },
  );

  it('retry asks again every query that failed, and none of the ones that loaded', async () => {
    answer.order = 500;
    answer.employees = 500;
    const { result } = renderDetail();

    await waitFor(() => expect(hits).toEqual({ order: 1, jobs: 1, employees: 1 }));
    await waitFor(() => expect(result.current.status).toBe('error'));

    answer.order = 'ok';
    answer.employees = 'ok';
    const detail = result.current;
    expectError(detail);
    act(() => {
      detail.retry();
    });

    await waitFor(() => expect(result.current.status).toBe('success'));
    expect(hits).toEqual({ order: 2, jobs: 1, employees: 2 });
  });

  it('stays loading while a catalog is still loading, even with the order already loaded', async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.get(listUrls.jobs, async () => {
        hits.jobs += 1;
        await gate;
        return HttpResponse.json(jobs as JsonBodyType);
      }),
    );
    const { result } = renderDetail();

    await waitFor(() => expect(queryClient.getQueryData(queryKeys.co(20))).toEqual(changeOrder20));
    await waitFor(() => expect(queryClient.getQueryData(queryKeys.employees)).toBeDefined());
    // No "Unknown job" flash: the job catalog is awaited.
    expect(result.current.status).toBe('loading');

    release();
    await waitFor(() => expect(result.current.status).toBe('success'));
    const detail = result.current;
    expectSuccess(detail);
    expect(detail.job).toEqual(job2408);
  });

  it('a job missing from the catalog is job null; a missing manager is "Employee #99", unknown', async () => {
    order = { ...changeOrder20, jobId: 8, employeeId: 99 };
    const { result } = renderDetail();

    await waitFor(() => expect(result.current.status).toBe('success'));
    const detail = result.current;
    expectSuccess(detail);
    expect(detail.job).toBeNull();
    expect(detail.managerName).toBe('Employee #99');
    expect(detail.managerUnknown).toBe(true);
  });

  it('the Terminated employee 41 is still named and not unknown', async () => {
    order = { ...changeOrder20, employeeId: 41 };
    const { result } = renderDetail();

    await waitFor(() => expect(result.current.status).toBe('success'));
    const detail = result.current;
    expectSuccess(detail);
    expect(detail.managerName).toBe('Indy Vaughn');
    expect(detail.managerUnknown).toBe(false);
  });

  describe('a background refetch over data already loaded', () => {
    /**
     * The detail plus an observer of each of its queries, rendered together: once an observer
     * sees its query in error, the detail of that same render is the one to check.
     */
    async function loaded() {
      const rendered = renderHook(
        () => ({
          detail: useChangeOrderDetail(20),
          order: useChangeOrder(20),
          jobs: useJobs(),
          employees: useEmployees(),
        }),
        { wrapper },
      );
      await waitFor(() => expect(rendered.result.current.detail.status).toBe('success'));
      return rendered;
    }

    const keyOf = {
      order: queryKeys.co(20),
      jobs: queryKeys.jobs,
      employees: queryKeys.employees,
    } as const;

    it.each<Endpoint>(['order', 'jobs', 'employees'])(
      'that fails with 500 (%s) stays in success with the data it had',
      async (endpoint) => {
        const { result } = await loaded();
        answer[endpoint] = 500;

        await act(async () => {
          await queryClient.refetchQueries({ queryKey: keyOf[endpoint], exact: true });
        });

        await waitFor(() => expect(result.current[endpoint].isError).toBe(true));
        expect(result.current[endpoint].data).toBeDefined();
        expect(hits[endpoint]).toBe(2);
        const detail = result.current.detail;
        expectSuccess(detail);
        expect(detail.changeOrder).toEqual(changeOrder20);
        expect(detail.job).toEqual(job2408);
        expect(detail.managerName).toBe('Glen Harper');
        expect(detail.managerUnknown).toBe(false);

        // Nothing failed with no data, so there is nothing to retry.
        expect(hits).toEqual({ order: 1, jobs: 1, employees: 1, [endpoint]: 2 });
      },
    );

    it('that answers 404 for the order is not-found', async () => {
      const { result } = await loaded();
      answer.order = 404;

      await act(async () => {
        await queryClient.refetchQueries({ queryKey: keyOf.order, exact: true });
      });

      await waitFor(() => expect(result.current.order.isError).toBe(true));
      // The old data is still in the cache, but the order no longer exists.
      expect(result.current.order.data).toEqual(changeOrder20);
      expect(result.current.detail.status).toBe('not-found');
    });
  });
});

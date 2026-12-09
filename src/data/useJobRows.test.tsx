import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { delay, http, HttpResponse, type JsonBodyType } from 'msw';
import { setupServer } from 'msw/node';
import type { ReactNode } from 'react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ApiError } from '@/api';
import { changeOrders } from '@/mocks/fixtures/changeOrders';
import { employees } from '@/mocks/fixtures/employees';
import { job2408, jobs } from '@/mocks/fixtures/jobs';
import { useChangeOrderSummary, useEmployees, useJobs } from './hooks';
import { queryKeys } from './queryKeys';
import { useJobRows } from './useJobRows';

type Endpoint = 'summary' | 'jobs' | 'employees';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

let queryClient: QueryClient;
let hits: Record<Endpoint, number>;
/** Endpoints that answer 500 the next time they are hit. */
let failNext: Set<Endpoint>;

function respond(endpoint: Endpoint, data: JsonBodyType) {
  return async () => {
    hits[endpoint] += 1;
    await delay(20);
    if (failNext.has(endpoint)) {
      failNext.delete(endpoint);
      return HttpResponse.json(
        { message: `${endpoint} is down`, status: 500, timestamp: '2026-12-02T10:00:00Z' },
        { status: 500 },
      );
    }
    return HttpResponse.json(data);
  };
}

beforeEach(() => {
  // No retries here: the retry policy is covered in retry.test.ts.
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  hits = { summary: 0, jobs: 0, employees: 0 };
  failNext = new Set();
  server.use(
    http.get('*/api/v2/job-management/change-order/all', respond('summary', changeOrders)),
    http.get('*/api/v1/job', respond('jobs', jobs)),
    http.get('*/api/v1/employee', respond('employees', employees)),
  );
});

afterEach(() => {
  queryClient.clear();
});

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

/** Waits until the refetched queries have answered: no longer loading and with no error. */
async function waitForRecovery(result: { current: ReturnType<typeof useJobRows> }) {
  await waitFor(() => {
    expect(result.current.isLoading).toBe(false);
    expect(result.current.isError).toBe(false);
  });
}

describe('useJobRows (4.2, D4)', () => {
  it('is loading until the three queries arrive, then joins summary, jobs and employees', async () => {
    const { result } = renderHook(() => useJobRows(), { wrapper });

    expect(result.current.isLoading).toBe(true);
    expect(result.current.rows).toEqual([]);

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.isError).toBe(false);
    expect(result.current.error).toBeNull();
    expect(result.current.rows).toEqual([
      { jobId: 7, job: job2408, total: 18, uncostedFinalized: 15 },
      // Job 8 is missing from the gateway fixtures: "Unknown job", last.
      { jobId: 8, job: null, total: 1, uncostedFinalized: 0 },
    ]);
    expect(hits).toEqual({ summary: 1, jobs: 1, employees: 1 });
  });

  it('names any employee, Terminated included, and falls back to "Employee #<id>"', async () => {
    const { result } = renderHook(() => useJobRows(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.employeeName(15)).toBe('Glen Harper');
    expect(result.current.employeeName(41)).toBe('Indy Vaughn');
    expect(result.current.employeeName(99)).toBe('Employee #99');
  });

  it.each<Endpoint>(['summary', 'jobs', 'employees'])(
    'is in error when the %s query fails (spec "Servicio caído")',
    async (endpoint) => {
      failNext.add(endpoint);
      const { result } = renderHook(() => useJobRows(), { wrapper });

      await waitFor(() => expect(result.current.isError).toBe(true));
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.error).toBeInstanceOf(ApiError);
      expect((result.current.error as ApiError).status).toBe(500);
      expect((result.current.error as ApiError).message).toBe(`${endpoint} is down`);
    },
  );

  it('refetch retries only the query that failed and then recovers', async () => {
    failNext.add('jobs');
    const { result } = renderHook(() => useJobRows(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(hits).toEqual({ summary: 1, jobs: 1, employees: 1 });

    act(() => {
      result.current.refetch();
    });

    // A refetch of a query with no data puts it back in "pending" (isLoading, no error) right away,
    // before the response: waiting only for `isError` to clear raced the 20 ms response under load.
    await waitForRecovery(result);
    expect(hits).toEqual({ summary: 1, jobs: 2, employees: 1 });
    expect(result.current.error).toBeNull();
    expect(result.current.rows[0]).toEqual({
      jobId: 7,
      job: job2408,
      total: 18,
      uncostedFinalized: 15,
    });
  });

  it('refetch retries every query that failed, and none of the ones that succeeded', async () => {
    failNext.add('summary');
    failNext.add('employees');
    const { result } = renderHook(() => useJobRows(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await waitFor(() => expect(hits).toEqual({ summary: 1, jobs: 1, employees: 1 }));
    expect(result.current.isError).toBe(true);

    act(() => {
      result.current.refetch();
    });

    // A refetch of a query with no data puts it back in "pending" (isLoading, no error) right away,
    // before the response: waiting only for `isError` to clear raced the 20 ms response under load.
    await waitForRecovery(result);
    expect(hits).toEqual({ summary: 2, jobs: 1, employees: 2 });
    expect(result.current.rows).toHaveLength(2);
    expect(result.current.employeeName(41)).toBe('Indy Vaughn');
  });
});

describe('useJobRows: a background refetch that fails over loaded data (plan 10)', () => {
  const keyOf: Record<Endpoint, readonly unknown[]> = {
    summary: queryKeys.coSummary,
    jobs: queryKeys.jobs,
    employees: queryKeys.employees,
  };

  it.each<Endpoint>(['summary', 'jobs', 'employees'])(
    'the %s query failing on refetch keeps the rows, with no error, and refetch() does not ask it again',
    async (endpoint) => {
      // useJobRows plus an observer of each of its queries, rendered together: once an observer
      // sees its query in error, the useJobRows result of that same render is the one to check.
      const { result } = renderHook(
        () => ({
          rows: useJobRows(),
          summary: useChangeOrderSummary(),
          jobs: useJobs(),
          employees: useEmployees(),
        }),
        { wrapper },
      );
      await waitFor(() => expect(result.current.rows.isLoading).toBe(false));
      const rowsBefore = result.current.rows.rows;

      failNext.add(endpoint);
      await act(async () => {
        await queryClient.refetchQueries({ queryKey: keyOf[endpoint], exact: true });
      });

      await waitFor(() => expect(result.current[endpoint].isError).toBe(true));
      expect(result.current[endpoint].data).toBeDefined();
      expect(hits[endpoint]).toBe(2);
      const rows = result.current.rows;
      expect(rows.isError).toBe(false);
      expect(rows.error).toBeNull();
      expect(rows.isLoading).toBe(false);
      expect(rows.rows).toEqual(rowsBefore);
      expect(rows.employeeName(15)).toBe('Glen Harper');

      act(() => {
        rows.refetch();
      });
      await act(async () => {
        await delay(50);
      });
      expect(hits).toEqual({ summary: 1, jobs: 1, employees: 1, [endpoint]: 2 });
    },
  );
});

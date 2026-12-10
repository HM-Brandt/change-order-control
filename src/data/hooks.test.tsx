import { QueryClient, QueryClientProvider, type QueryKey } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { changeOrder20, changeOrders } from '@/mocks/fixtures/changeOrders';
import { changeOrder20Costs, saveChangeOrder20Costs } from '@/mocks/fixtures/costs';
import { employees } from '@/mocks/fixtures/employees';
import { jobs } from '@/mocks/fixtures/jobs';
import {
  useChangeOrder,
  useChangeOrderSummary,
  useChangeOrdersByJob,
  useCosts,
  useEmployees,
  useJobs,
  usePrintChangeOrders,
  useSaveCosts,
} from './hooks';
import { queryKeys } from './queryKeys';
import * as repositories from './repositories';

// The hooks are tested against the repository functions; the URLs are covered in repositories.test.ts.
vi.mock('./repositories', () => ({
  getJobs: vi.fn(),
  getEmployees: vi.fn(),
  getChangeOrderSummary: vi.fn(),
  getChangeOrdersByJob: vi.fn(),
  getChangeOrder: vi.fn(),
  getCosts: vi.fn(),
  saveCosts: vi.fn(),
  getChangeOrderPdf: vi.fn(),
  getChangeOrdersPdf: vi.fn(),
}));

const repo = vi.mocked(repositories);

const MINUTE = 60_000;

let queryClient: QueryClient;

beforeEach(() => {
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  repo.getJobs.mockResolvedValue(jobs);
  repo.getEmployees.mockResolvedValue(employees);
  repo.getChangeOrderSummary.mockResolvedValue([{ jobId: 7, total: 18, uncostedFinalized: 15 }]);
  repo.getChangeOrdersByJob.mockResolvedValue(changeOrders.filter((order) => order.jobId === 7));
  repo.getChangeOrder.mockResolvedValue(changeOrder20);
  repo.getCosts.mockResolvedValue(changeOrder20Costs);
  repo.saveCosts.mockResolvedValue(changeOrder20Costs);
});

afterEach(() => {
  queryClient.clear();
  vi.clearAllMocks();
});

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

/** staleTime the hook's observer registered for this exact key. */
function staleTimeOf(queryKey: QueryKey): unknown {
  const query = queryClient.getQueryCache().find({ queryKey, exact: true });
  expect(query, `query ${JSON.stringify(queryKey)} is in the cache`).toBeDefined();
  return query?.observers[0]?.options.staleTime;
}

describe('query keys (D3)', () => {
  it('match the keys of the D3 table', () => {
    expect(queryKeys.jobs).toEqual(['jobs']);
    expect(queryKeys.employees).toEqual(['employees']);
    expect(queryKeys.coSummary).toEqual(['co-summary']);
    expect(queryKeys.coByJob(7)).toEqual(['co-by-job', 7]);
    expect(queryKeys.co(20)).toEqual(['co', 20]);
    expect(queryKeys.coCosts(20)).toEqual(['co-costs', 20]);
  });
});

describe('query hooks: key, staleTime and repository (4.1, D3)', () => {
  it('useJobs: ["jobs"], 30 min, getJobs', async () => {
    const { result } = renderHook(() => useJobs(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(jobs);
    expect(repo.getJobs).toHaveBeenCalledTimes(1);
    expect(staleTimeOf(['jobs'])).toBe(30 * MINUTE);
  });

  it('useEmployees: ["employees"], 30 min, getEmployees', async () => {
    const { result } = renderHook(() => useEmployees(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(employees);
    expect(repo.getEmployees).toHaveBeenCalledTimes(1);
    expect(staleTimeOf(['employees'])).toBe(30 * MINUTE);
  });

  it('useChangeOrderSummary: ["co-summary"], 1 min, getChangeOrderSummary', async () => {
    const { result } = renderHook(() => useChangeOrderSummary(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([{ jobId: 7, total: 18, uncostedFinalized: 15 }]);
    expect(repo.getChangeOrderSummary).toHaveBeenCalledTimes(1);
    expect(staleTimeOf(['co-summary'])).toBe(MINUTE);
  });

  it('useChangeOrdersByJob(7): ["co-by-job", 7], 1 min, getChangeOrdersByJob(7)', async () => {
    const { result } = renderHook(() => useChangeOrdersByJob(7), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toHaveLength(18);
    expect(repo.getChangeOrdersByJob).toHaveBeenCalledWith(7);
    expect(staleTimeOf(['co-by-job', 7])).toBe(MINUTE);
  });

  it('useChangeOrdersByJob with enabled: false does not load (row collapsed)', async () => {
    const { result } = renderHook(() => useChangeOrdersByJob(7, { enabled: false }), { wrapper });

    // Give a disabled query the chance to (wrongly) start.
    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.fetchStatus).toBe('idle');
    expect(result.current.data).toBeUndefined();
    expect(repo.getChangeOrdersByJob).not.toHaveBeenCalled();
  });

  it('useChangeOrder(20): ["co", 20], staleTime 0, getChangeOrder(20)', async () => {
    const { result } = renderHook(() => useChangeOrder(20), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(changeOrder20);
    expect(repo.getChangeOrder).toHaveBeenCalledWith(20);
    expect(staleTimeOf(['co', 20])).toBe(0);
  });

  it('useCosts(20): ["co-costs", 20], staleTime 0, getCosts(20)', async () => {
    const { result } = renderHook(() => useCosts(20), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(changeOrder20Costs);
    expect(repo.getCosts).toHaveBeenCalledWith(20);
    expect(staleTimeOf(['co-costs', 20])).toBe(0);
  });

  it('useCosts with enabled: false does not load', async () => {
    const { result } = renderHook(() => useCosts(20, { enabled: false }), { wrapper });

    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.fetchStatus).toBe('idle');
    expect(repo.getCosts).not.toHaveBeenCalled();
  });

  it('useChangeOrder with enabled: false does not load (detail with an invalid :id, plan 10)', async () => {
    const { result } = renderHook(() => useChangeOrder(0, { enabled: false }), { wrapper });

    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.fetchStatus).toBe('idle');
    expect(result.current.data).toBeUndefined();
    expect(repo.getChangeOrder).not.toHaveBeenCalled();
  });
});

describe('useSaveCosts (4.1, D3)', () => {
  const unrelatedKeys: QueryKey[] = [['co', 21], ['co-by-job', 8], ['jobs'], ['employees']];

  function seedCache() {
    queryClient.setQueryData(['co', 20], changeOrder20);
    queryClient.setQueryData(
      ['co-by-job', 7],
      changeOrders.filter((o) => o.jobId === 7),
    );
    queryClient.setQueryData(['co-summary'], [{ jobId: 7, total: 18, uncostedFinalized: 15 }]);
    queryClient.setQueryData(['co-costs', 20], { changeOrderId: 20, amount: 0, tasks: [] });
    for (const key of unrelatedKeys) queryClient.setQueryData(key, { seeded: true });
  }

  const isInvalidated = (queryKey: QueryKey) => queryClient.getQueryState(queryKey)?.isInvalidated;

  it("saves, puts the server's response in ['co-costs', id] and invalidates co, co-by-job and co-summary", async () => {
    seedCache();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const { result } = renderHook(() => useSaveCosts({ changeOrderId: 20, jobId: 7 }), {
      wrapper,
    });

    await act(async () => {
      await result.current.mutateAsync(saveChangeOrder20Costs);
    });

    expect(repo.saveCosts).toHaveBeenCalledWith(20, saveChangeOrder20Costs);
    expect(queryClient.getQueryData(['co-costs', 20])).toEqual(changeOrder20Costs);

    const invalidatedKeys = invalidate.mock.calls.map(([filters]) => filters?.queryKey);
    expect(invalidatedKeys).toHaveLength(3);
    expect(invalidatedKeys).toEqual(
      expect.arrayContaining([['co', 20], ['co-by-job', 7], ['co-summary']]),
    );
    expect(isInvalidated(['co', 20])).toBe(true);
    expect(isInvalidated(['co-by-job', 7])).toBe(true);
    expect(isInvalidated(['co-summary'])).toBe(true);
    // The costs cache holds the fresh server response; it is not invalidated.
    expect(isInvalidated(['co-costs', 20])).toBe(false);
    for (const key of unrelatedKeys) expect(isInvalidated(key)).toBe(false);
  });

  it('on error: neither touches the costs cache nor invalidates anything', async () => {
    seedCache();
    repo.saveCosts.mockRejectedValueOnce(new Error('Validation failed'));
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const { result } = renderHook(() => useSaveCosts({ changeOrderId: 20, jobId: 7 }), {
      wrapper,
    });

    await act(async () => {
      await result.current.mutateAsync(saveChangeOrder20Costs).catch(() => undefined);
    });

    // The observer's state reaches the hook through notifyManager's batched schedule.
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(queryClient.getQueryData(['co-costs', 20])).toEqual({
      changeOrderId: 20,
      amount: 0,
      tasks: [],
    });
    expect(invalidate).not.toHaveBeenCalled();
    expect(isInvalidated(['co', 20])).toBe(false);
  });
});

describe('usePrintChangeOrders (16.1, D16)', () => {
  const pdf = new Blob(['%PDF-1.4'], { type: 'application/pdf' });
  const item20 = { changeOrderId: 20, jobNumber: '2408', jobName: 'Riverside Warehouse' };
  const item21 = { changeOrderId: 21, jobNumber: '2408', jobName: 'Riverside Warehouse' };

  beforeEach(() => {
    repo.getChangeOrderPdf.mockResolvedValue(pdf);
    repo.getChangeOrdersPdf.mockResolvedValue(pdf);
  });

  it('one item uses the single GET (getChangeOrderPdf)', async () => {
    const { result } = renderHook(() => usePrintChangeOrders(), { wrapper });

    let blob: Blob | undefined;
    await act(async () => {
      blob = await result.current.mutateAsync([item20]);
    });

    expect(blob).toBe(pdf);
    expect(repo.getChangeOrderPdf).toHaveBeenCalledTimes(1);
    expect(repo.getChangeOrderPdf).toHaveBeenCalledWith(item20);
    expect(repo.getChangeOrdersPdf).not.toHaveBeenCalled();
  });

  it('two items use the batch POST (getChangeOrdersPdf) with both, in order', async () => {
    const { result } = renderHook(() => usePrintChangeOrders(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync([item21, item20]);
    });

    expect(repo.getChangeOrdersPdf).toHaveBeenCalledTimes(1);
    expect(repo.getChangeOrdersPdf).toHaveBeenCalledWith([item21, item20]);
    expect(repo.getChangeOrderPdf).not.toHaveBeenCalled();
  });

  it('caches and invalidates nothing', async () => {
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const { result } = renderHook(() => usePrintChangeOrders(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync([item20]);
    });

    expect(invalidate).not.toHaveBeenCalled();
    expect(queryClient.getQueryCache().getAll()).toEqual([]);
  });
});

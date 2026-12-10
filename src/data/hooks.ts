import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PdfReportItem, SaveCostsRequest } from '@/types';
import { queryKeys } from './queryKeys';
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

// staleTime per query (D3).
const MINUTE = 60_000;
const CATALOG_STALE_TIME = 30 * MINUTE;
const SUMMARY_STALE_TIME = MINUTE;

interface EnabledOption {
  enabled?: boolean;
}

export function useJobs() {
  return useQuery({ queryKey: queryKeys.jobs, queryFn: getJobs, staleTime: CATALOG_STALE_TIME });
}

export function useEmployees() {
  return useQuery({
    queryKey: queryKeys.employees,
    queryFn: getEmployees,
    staleTime: CATALOG_STALE_TIME,
  });
}

export function useChangeOrderSummary() {
  return useQuery({
    queryKey: queryKeys.coSummary,
    queryFn: getChangeOrderSummary,
    staleTime: SUMMARY_STALE_TIME,
  });
}

/** Loaded only when the job row is expanded (`enabled`). */
export function useChangeOrdersByJob(jobId: number, { enabled = true }: EnabledOption = {}) {
  return useQuery({
    queryKey: queryKeys.coByJob(jobId),
    queryFn: () => getChangeOrdersByJob(jobId),
    staleTime: SUMMARY_STALE_TIME,
    enabled,
  });
}

/** The detail page passes `enabled: false` when the `:id` in the URL is not a valid id. */
export function useChangeOrder(id: number, { enabled = true }: EnabledOption = {}) {
  return useQuery({
    queryKey: queryKeys.co(id),
    queryFn: () => getChangeOrder(id),
    staleTime: 0,
    enabled,
  });
}

export function useCosts(id: number, { enabled = true }: EnabledOption = {}) {
  return useQuery({
    queryKey: queryKeys.coCosts(id),
    queryFn: () => getCosts(id),
    staleTime: 0,
    enabled,
  });
}

/**
 * Saves every cost line of the order. On success the costs cache takes the server's response and
 * the order, its job's list and the summary are invalidated so `amount` refreshes (D3).
 */
export function useSaveCosts({ changeOrderId, jobId }: { changeOrderId: number; jobId: number }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: SaveCostsRequest) => saveCosts(changeOrderId, body),
    onSuccess: async (response) => {
      queryClient.setQueryData(queryKeys.coCosts(changeOrderId), response);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.co(changeOrderId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.coByJob(jobId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.coSummary }),
      ]);
    },
  });
}

/**
 * The PDF of one or more change orders (D16): one item uses the GET that exists today, two or more
 * the batch POST. Nothing is cached or invalidated.
 */
export function usePrintChangeOrders() {
  return useMutation({
    mutationFn: (items: PdfReportItem[]) =>
      items.length === 1 ? getChangeOrderPdf(items[0]) : getChangeOrdersPdf(items),
  });
}

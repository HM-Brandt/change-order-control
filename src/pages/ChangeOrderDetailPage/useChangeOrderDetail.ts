import { useCallback, useMemo } from 'react';
import { ApiError } from '@/api';
import { employeeName, indexBy, useChangeOrder, useEmployees, useJobs } from '@/data';
import type { ChangeOrderResponseDTO, Job } from '@/types';

export type ChangeOrderDetail =
  | { status: 'loading' }
  /** The `:id` is not a valid id, or the order answered 404. */
  | { status: 'not-found' }
  /** Any other failure of the order, the jobs catalog or the employees catalog with no data loaded. */
  | { status: 'error'; retry: () => void }
  | {
      status: 'success';
      changeOrder: ChangeOrderResponseDTO;
      /** `null`: the job is not in the catalog ("Unknown job"). */
      job: Job | null;
      managerName: string;
      managerUnknown: boolean;
    };

/** Joins the order with the jobs and employees catalogs. `id === null` sends no request. */
export function useChangeOrderDetail(id: number | null): ChangeOrderDetail {
  const order = useChangeOrder(id ?? 0, { enabled: id !== null });
  const jobs = useJobs();
  const employees = useEmployees();

  const jobsById = useMemo(() => indexBy(jobs.data ?? [], (job) => job.jobsId), [jobs.data]);
  const employeesById = useMemo(
    () => indexBy(employees.data ?? [], (employee) => employee.employeesId),
    [employees.data],
  );

  // A background refetch that fails over data already loaded keeps showing that data.
  const orderFailed = order.isError && order.data === undefined;
  const jobsFailed = jobs.isError && jobs.data === undefined;
  const employeesFailed = employees.isError && employees.data === undefined;
  const refetchOrder = order.refetch;
  const refetchJobs = jobs.refetch;
  const refetchEmployees = employees.refetch;

  const retry = useCallback(() => {
    if (orderFailed) void refetchOrder();
    if (jobsFailed) void refetchJobs();
    if (employeesFailed) void refetchEmployees();
  }, [orderFailed, jobsFailed, employeesFailed, refetchOrder, refetchJobs, refetchEmployees]);

  if (id === null) return { status: 'not-found' };
  // Even over loaded data: a 404 on refetch means the order no longer exists.
  if (order.isError && order.error instanceof ApiError && order.error.status === 404) {
    return { status: 'not-found' };
  }
  if (orderFailed || jobsFailed || employeesFailed) return { status: 'error', retry };
  // The catalogs are awaited too, so "Unknown job" or "Employee #…" never flash before the names.
  if (order.data === undefined || jobs.data === undefined || employees.data === undefined) {
    return { status: 'loading' };
  }

  const changeOrder = order.data;
  return {
    status: 'success',
    changeOrder,
    job: jobsById.get(changeOrder.jobId) ?? null,
    managerName: employeeName(employeesById, changeOrder.employeeId),
    managerUnknown: !employeesById.has(changeOrder.employeeId),
  };
}

import { useCallback, useMemo } from 'react';
import { useChangeOrderSummary, useEmployees, useJobs } from './hooks';
import { buildJobRows, employeeName, indexBy, type JobRow } from './jobRows';

export interface JobRowsResult {
  /** Unfiltered; the page filters them with `filterJobRows`. */
  rows: JobRow[];
  employeeName: (employeeId: number) => string;
  /** `false`: the employee is not in the catalog and `employeeName` returns the fallback. */
  isKnownEmployee: (employeeId: number) => boolean;
  /** Any of the three queries is still loading for the first time. */
  isLoading: boolean;
  /**
   * Any of the three queries failed with no data loaded. A background refetch that fails over
   * data already loaded does not count: the rows keep showing that data.
   */
  isError: boolean;
  /** The first error of a query that failed with no data, or `null`. */
  error: unknown;
  /** Refetches only the queries that failed with no data. */
  refetch: () => void;
}

/** Joins the summary with jobs and employees (D4). Employees are not filtered by status. */
export function useJobRows(): JobRowsResult {
  const summary = useChangeOrderSummary();
  const jobs = useJobs();
  const employees = useEmployees();

  const jobsById = useMemo(() => indexBy(jobs.data ?? [], (job) => job.jobsId), [jobs.data]);
  const employeesById = useMemo(
    () => indexBy(employees.data ?? [], (employee) => employee.employeesId),
    [employees.data],
  );
  const rows = useMemo(() => buildJobRows(summary.data ?? [], jobsById), [summary.data, jobsById]);
  const nameOf = useCallback(
    (employeeId: number) => employeeName(employeesById, employeeId),
    [employeesById],
  );
  const isKnownEmployee = useCallback(
    (employeeId: number) => employeesById.has(employeeId),
    [employeesById],
  );

  const queries = [summary, jobs, employees];
  const failed = queries.filter((query) => query.isError && query.data === undefined);
  const refetchSummary = summary.refetch;
  const refetchJobs = jobs.refetch;
  const refetchEmployees = employees.refetch;
  const summaryFailed = summary.isError && summary.data === undefined;
  const jobsFailed = jobs.isError && jobs.data === undefined;
  const employeesFailed = employees.isError && employees.data === undefined;

  const refetch = useCallback(() => {
    if (summaryFailed) void refetchSummary();
    if (jobsFailed) void refetchJobs();
    if (employeesFailed) void refetchEmployees();
  }, [summaryFailed, jobsFailed, employeesFailed, refetchSummary, refetchJobs, refetchEmployees]);

  return {
    rows,
    employeeName: nameOf,
    isKnownEmployee,
    isLoading: queries.some((query) => query.isLoading),
    isError: failed.length > 0,
    error: failed[0]?.error ?? null,
    refetch,
  };
}

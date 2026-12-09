import { useCallback } from 'react';
import { useSearchParams } from 'react-router';

const QUERY_PARAM = 'q';
const JOB_PARAM = 'job';

export interface ListUrlState {
  /** `?q=`; `''` when absent. */
  query: string;
  setQuery: (query: string) => void;
  /** `?job=`; `null` when absent or not a non-negative integer. */
  expandedJobId: number | null;
  /** Opens that job, or closes it if it was already open. */
  toggleJob: (jobId: number) => void;
}

function parseJobId(value: string | null): number | null {
  if (value === null || !/^\d+$/.test(value)) return null;
  const jobId = Number(value);
  return Number.isSafeInteger(jobId) ? jobId : null;
}

/**
 * The list's filter and expanded job live in the URL. Writes replace the current history entry, so
 * typing or expanding never fills the history and "back" from the detail returns here in one step.
 */
export function useListUrlState(): ListUrlState {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get(QUERY_PARAM) ?? '';
  const expandedJobId = parseJobId(searchParams.get(JOB_PARAM));

  const setQuery = useCallback(
    (next: string) => {
      setSearchParams(
        (prev) => {
          const params = new URLSearchParams(prev);
          if (next === '') params.delete(QUERY_PARAM);
          else params.set(QUERY_PARAM, next);
          return params;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const toggleJob = useCallback(
    (jobId: number) => {
      setSearchParams(
        (prev) => {
          const params = new URLSearchParams(prev);
          if (parseJobId(prev.get(JOB_PARAM)) === jobId) params.delete(JOB_PARAM);
          else params.set(JOB_PARAM, String(jobId));
          return params;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  return { query, setQuery, expandedJobId, toggleJob };
}

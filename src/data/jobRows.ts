import { en } from '@/i18n/en';
import type { ChangeOrderJobSummary, Employee, Job } from '@/types';

export interface JobRow {
  jobId: number;
  /** `null` = "Unknown job": the job does not exist in the gateway. */
  job: Job | null;
  total: number;
  uncostedFinalized: number;
}

export function indexBy<T>(items: T[], key: (item: T) => number): Map<number, T> {
  return new Map(items.map((item) => [key(item), item]));
}

function compareRows(a: JobRow, b: JobRow): number {
  if (a.job && b.job) {
    const byNumber = (b.job.number ?? '').localeCompare(a.job.number ?? '', undefined, {
      numeric: true,
    });
    return byNumber !== 0 ? byNumber : a.jobId - b.jobId;
  }
  if (a.job) return -1;
  if (b.job) return 1;
  return a.jobId - b.jobId;
}

/**
 * One row per job in the summary (jobs without orders are not in it). Sorted by job number,
 * descending (numeric compare); unknown jobs go last, by `jobId`.
 */
export function buildJobRows(
  summary: ChangeOrderJobSummary[],
  jobsById: Map<number, Job>,
): JobRow[] {
  return summary
    .map(({ jobId, total, uncostedFinalized }) => ({
      jobId,
      job: jobsById.get(jobId) ?? null,
      total,
      uncostedFinalized,
    }))
    .sort(compareRows);
}

/** First and last name of any employee, Terminated included; "Employee #<id>" if unknown. */
export function employeeName(employeesById: Map<number, Employee>, employeeId: number): string {
  const employee = employeesById.get(employeeId);
  const name = [employee?.firstName, employee?.lastName]
    .map((part) => part?.trim() ?? '')
    .filter((part) => part !== '')
    .join(' ');
  return name || en.common.employeeFallback(employeeId);
}

/** Lower case, no accents, trimmed: "  Café " → "cafe". */
export function normalizeSearch(text: string | null | undefined): string {
  if (!text) return '';
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

/** Matches the job number, name or address. An unknown job only matches an empty query. */
export function matchesJobQuery(row: JobRow, query: string): boolean {
  const needle = normalizeSearch(query);
  if (needle === '') return true;
  if (!row.job) return false;
  const { number, name, address } = row.job;
  return [number, name, address].some((field) => normalizeSearch(field).includes(needle));
}

export function filterJobRows(rows: JobRow[], query: string): JobRow[] {
  return rows.filter((row) => matchesJobQuery(row, query));
}

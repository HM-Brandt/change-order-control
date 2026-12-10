import type { Job, PdfReportItem } from '@/types';

/** Most reports per print (D16): the batch endpoint rejects more. */
export const MAX_PDF_BATCH = 50;

// Length limits of the PDF endpoints' query params and batch fields (D16).
const MAX_JOB_NUMBER = 50;
const MAX_JOB_NAME = 150;
const MAX_EMPLOYEE_NAME = 150;

/** Trimmed and cut to `max` UTF-16 units (the backend's limit); `undefined` if empty. */
function clean(value: string | null | undefined, max: number): string | undefined {
  const trimmed = value?.trim() ?? '';
  if (trimmed === '') return undefined;
  let cut = trimmed.slice(0, max);
  // Never leave half of a surrogate pair at the end.
  if (/[\uD800-\uDBFF]$/.test(cut)) cut = cut.slice(0, -1);
  return cut === '' ? undefined : cut;
}

export interface PdfReportItemSource {
  changeOrderId: number;
  /** `null`: the job is not in the catalog, so no job number or name is sent. */
  job: Job | null;
  /** As shown in the UI, which may be the "Employee #57" fallback. */
  managerName: string;
  /** `true`: `managerName` is the fallback and is not sent. */
  managerUnknown: boolean;
}

/**
 * The item the PDF endpoints receive (D16): the job's number and name only for a known job and the
 * manager's name only for a known employee, never "Unknown job" or "Employee #57". Empty values
 * are left out.
 */
export function toPdfReportItem({
  changeOrderId,
  job,
  managerName,
  managerUnknown,
}: PdfReportItemSource): PdfReportItem {
  const item: PdfReportItem = { changeOrderId };
  const jobNumber = clean(job?.number, MAX_JOB_NUMBER);
  const jobName = clean(job?.name, MAX_JOB_NAME);
  const employeeName = managerUnknown ? undefined : clean(managerName, MAX_EMPLOYEE_NAME);
  if (jobNumber !== undefined) item.jobNumber = jobNumber;
  if (jobName !== undefined) item.jobName = jobName;
  if (employeeName !== undefined) item.employeeName = employeeName;
  return item;
}

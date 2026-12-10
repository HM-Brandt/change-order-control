import { gateway, jobManagement } from '@/api';
import type {
  ChangeOrderCosts,
  ChangeOrderJobSummary,
  ChangeOrderResponseDTO,
  Employee,
  Job,
  PdfReportItem,
  SaveCostsRequest,
} from '@/types';
import { summarizeByJob } from './summarizeByJob';

// D4: the only place that knows the URLs. Errors arrive as ApiError from api/http.ts.

export async function getJobs(): Promise<Job[]> {
  const { data } = await gateway.get<Job[]>('/api/v1/job');
  return data;
}

export async function getEmployees(): Promise<Employee[]> {
  const { data } = await gateway.get<Employee[]>('/api/v1/employee');
  return data;
}

/** Reduces `/change-order/all` on the client until `summary-by-job` exists (D4, D7). */
export async function getChangeOrderSummary(): Promise<ChangeOrderJobSummary[]> {
  const { data } = await jobManagement.get<ChangeOrderResponseDTO[]>('/change-order/all');
  return summarizeByJob(data);
}

export async function getChangeOrdersByJob(jobId: number): Promise<ChangeOrderResponseDTO[]> {
  const { data } = await jobManagement.get<ChangeOrderResponseDTO[]>(`/change-order/job/${jobId}`);
  return data;
}

/** A missing order rejects with `ApiError` status 404. */
export async function getChangeOrder(id: number): Promise<ChangeOrderResponseDTO> {
  const { data } = await jobManagement.get<ChangeOrderResponseDTO>(`/change-order/${id}`);
  return data;
}

export async function getCosts(id: number): Promise<ChangeOrderCosts> {
  const { data } = await jobManagement.get<ChangeOrderCosts>(`/change-order/${id}/costs`);
  return data;
}

/** Replaces every cost line of the order; the response carries the server's totals (D7). */
export async function saveCosts(id: number, body: SaveCostsRequest): Promise<ChangeOrderCosts> {
  const { data } = await jobManagement.put<ChangeOrderCosts>(`/change-order/${id}/costs`, body);
  return data;
}

const PDF_TYPE = 'application/pdf';

/** The viewer needs the PDF type on the Blob: a server that answers another type still opens. */
function asPdf(blob: Blob): Blob {
  return blob.type === PDF_TYPE ? blob : new Blob([blob], { type: PDF_TYPE });
}

/**
 * The PDF of one change order (D16). Undefined fields are not sent. A missing order rejects with
 * `ApiError` status 404 and the server's message.
 */
export async function getChangeOrderPdf(item: PdfReportItem): Promise<Blob> {
  const { changeOrderId, jobNumber, jobName, employeeName } = item;
  const { data } = await jobManagement.get<Blob>(`/reports/change-orders/${changeOrderId}/pdf`, {
    params: { jobNumber, jobName, employeeName },
    responseType: 'blob',
  });
  return asPdf(data);
}

/**
 * One PDF with every order, in the order of `items` (D16 batch endpoint).
 * The body is the bare array of 1–50 items, not an object wrapping it.
 */
export async function getChangeOrdersPdf(items: PdfReportItem[]): Promise<Blob> {
  const { data } = await jobManagement.post<Blob>('/reports/change-orders/pdf', items, {
    responseType: 'blob',
  });
  return asPdf(data);
}

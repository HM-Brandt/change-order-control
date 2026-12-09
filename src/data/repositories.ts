import { gateway, jobManagement } from '@/api';
import type {
  ChangeOrderCosts,
  ChangeOrderJobSummary,
  ChangeOrderResponseDTO,
  Employee,
  Job,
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

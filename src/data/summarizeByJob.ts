import { toBig } from '@/lib/money';
import type { ChangeOrderJobSummary, ChangeOrderResponseDTO, ReportCost } from '@/types';

/**
 * "Pending costs" heuristic (D4, design Risks): FINALIZED with `amount` 0. An order costed at $0
 * also counts as pending; an amount that cannot be parsed counts as 0.
 */
export function isUncostedFinalized(order: ChangeOrderResponseDTO): boolean {
  if (order.orderStatus !== 'FINALIZED') return false;
  const amount = toBig(order.amount);
  return amount === null || amount.eq(0);
}

/** Cost cell of a report in the list; "pending" follows the same rule as the job count. */
export function toReportCost(order: ChangeOrderResponseDTO): ReportCost {
  if (isUncostedFinalized(order)) return { state: 'pending' };
  const amount = toBig(order.amount);
  if (amount !== null && amount.gt(0)) return { state: 'costed', amount: order.amount };
  return { state: 'none' };
}

/** Groups `/all` by `jobId`, keeping the order in which each job first appears. */
export function summarizeByJob(orders: ChangeOrderResponseDTO[]): ChangeOrderJobSummary[] {
  const byJob = new Map<number, ChangeOrderJobSummary>();
  for (const order of orders) {
    let summary = byJob.get(order.jobId);
    if (!summary) {
      summary = { jobId: order.jobId, total: 0, uncostedFinalized: 0 };
      byJob.set(order.jobId, summary);
    }
    summary.total += 1;
    if (isUncostedFinalized(order)) summary.uncostedFinalized += 1;
  }
  return [...byJob.values()];
}

import { useState } from 'react';
import { ReportList, type ReportListItem } from '@/components/organisms';
import { MAX_PDF_BATCH, toPdfReportItem, toReportCost, useChangeOrdersByJob } from '@/data';
import type { ChangeOrderResponseDTO, Job, PdfReportItem } from '@/types';

export interface JobReportsSectionProps {
  jobId: number;
  /** The job of the row; `null` = not in the catalog, so the PDF goes without job data (D16). */
  job: Job | null;
  employeeName: (employeeId: number) => string;
  isKnownEmployee: (employeeId: number) => boolean;
  onIdCopied: () => void;
  onIdCopyError: (error: unknown) => void;
  /** Prints the selected reports, in the list's order (the page's `usePrintPdf`). */
  onPrint: (items: PdfReportItem[]) => void;
  printing: boolean;
}

/** Only the ids that are still in the job's reports; the same Set when nothing changes. */
function keepExisting(
  selected: Set<number>,
  orders: ChangeOrderResponseDTO[] | undefined,
): Set<number> {
  if (selected.size === 0 || orders === undefined) return selected;
  const ids = new Set(orders.map((co) => co.id));
  const kept = new Set([...selected].filter((id) => ids.has(id)));
  return kept.size === selected.size ? selected : kept;
}

/**
 * The reports of the expanded job. JobAccordionList mounts it only for that job, so the request
 * goes out on the first expand; later expands within the staleTime come from the cache (D3).
 * The print selection lives here, so collapsing the job clears it (D16).
 */
export function JobReportsSection({
  jobId,
  job,
  employeeName,
  isKnownEmployee,
  onIdCopied,
  onIdCopyError,
  onPrint,
  printing,
}: JobReportsSectionProps) {
  const { data, isPending, isError, refetch } = useChangeOrdersByJob(jobId);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(() => new Set());
  // A refetch can drop orders: their ids leave the selection (adjusted while rendering, no effect).
  const [seenData, setSeenData] = useState(data);
  if (data !== seenData) {
    setSeenData(data);
    setSelectedIds((selected) => keepExisting(selected, data));
  }

  if (isPending) return <ReportList status="loading" />;
  if (isError) return <ReportList status="error" onRetry={() => void refetch()} />;

  // ReportList sorts them by date.
  const reports: ReportListItem[] = data.map((co) => ({
    id: co.id,
    orderNumber: co.orderNumber,
    orderDate: co.orderDate,
    managerName: employeeName(co.employeeId),
    managerUnknown: !isKnownEmployee(co.employeeId),
    status: co.orderStatus,
    cost: toReportCost(co),
    href: `/change-orders/${co.id}`,
  }));

  const onPrintSelected = (orderedIds: number[]) => {
    const byId = new Map(data.map((co) => [co.id, co]));
    const items = orderedIds.flatMap((id) => {
      const co = byId.get(id);
      return co
        ? [
            toPdfReportItem({
              changeOrderId: co.id,
              job,
              managerName: employeeName(co.employeeId),
              managerUnknown: !isKnownEmployee(co.employeeId),
            }),
          ]
        : [];
    });
    // The selection stays, so the same reports can be printed again.
    onPrint(items);
  };

  return (
    <ReportList
      status="success"
      reports={reports}
      onIdCopied={onIdCopied}
      onIdCopyError={onIdCopyError}
      selectedIds={selectedIds}
      onSelectedIdsChange={setSelectedIds}
      onPrintSelected={onPrintSelected}
      printing={printing}
      maxSelection={MAX_PDF_BATCH}
    />
  );
}

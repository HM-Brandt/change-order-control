import { ReportList, type ReportListItem } from '@/components/organisms';
import { toReportCost, useChangeOrdersByJob } from '@/data';

export interface JobReportsSectionProps {
  jobId: number;
  employeeName: (employeeId: number) => string;
  isKnownEmployee: (employeeId: number) => boolean;
  onIdCopied: () => void;
  onIdCopyError: (error: unknown) => void;
}

/**
 * The reports of the expanded job. JobAccordionList mounts it only for that job, so the request
 * goes out on the first expand; later expands within the staleTime come from the cache (D3).
 */
export function JobReportsSection({
  jobId,
  employeeName,
  isKnownEmployee,
  onIdCopied,
  onIdCopyError,
}: JobReportsSectionProps) {
  const { data, isPending, isError, refetch } = useChangeOrdersByJob(jobId);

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

  return (
    <ReportList
      status="success"
      reports={reports}
      onIdCopied={onIdCopied}
      onIdCopyError={onIdCopyError}
    />
  );
}

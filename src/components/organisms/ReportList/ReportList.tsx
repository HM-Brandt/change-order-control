import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { LoadingIndicator } from '@/components/atoms';
import { IdField, ReportSummary, StateMessage, reportSummaryColumns } from '@/components/molecules';
import { en } from '@/i18n/en';
import type { ChangeOrderStatus, ReportCost } from '@/types';
import { useIsDesktop } from '../useIsDesktop';

export interface ReportListItem {
  id: number;
  orderNumber: number;
  /** `'YYYY-MM-DD'`. */
  orderDate: string;
  /** Already resolved, including the "Employee #57" fallback. */
  managerName: string;
  managerUnknown?: boolean;
  status: ChangeOrderStatus;
  /** Cost cell, resolved by the page with `toReportCost`. */
  cost: ReportCost;
  /** URL of the detail page, built by the page. */
  href: string;
}

export interface ReportListProps {
  status: 'loading' | 'error' | 'success';
  /** Used with status `'success'`. */
  reports?: ReportListItem[];
  /** The retry button of the error state. */
  onRetry?: () => void;
  /** The page shows the snackbar (9.5). */
  onIdCopied?: () => void;
  onIdCopyError?: (error: unknown) => void;
}

const headerLabels = [
  en.list.report.manager,
  en.list.report.orderDate,
  en.list.report.orderNumber,
  en.list.report.status,
  en.list.report.cost,
  en.list.report.id,
  '',
];

/** Newest first; same date (common in real data) → higher id first. Never mutates the input. */
function sortReports(reports: ReportListItem[]): ReportListItem[] {
  return [...reports].sort((a, b) => {
    if (a.orderDate !== b.orderDate) return a.orderDate < b.orderDate ? 1 : -1;
    return b.id - a.id;
  });
}

export function ReportList({
  status,
  reports = [],
  onRetry,
  onIdCopied,
  onIdCopyError,
}: ReportListProps) {
  const isDesktop = useIsDesktop();

  if (status === 'loading') {
    return <LoadingIndicator size="small" label={en.list.loadingReports} showLabel />;
  }

  if (status === 'error') {
    return (
      <StateMessage
        tone="error"
        title={en.list.reportsError}
        description={en.list.reportsErrorHint}
        onAction={onRetry}
      />
    );
  }

  if (reports.length === 0) {
    return <StateMessage tone="empty" title={en.list.noReports} />;
  }

  const variant = isDesktop ? 'row' : 'card';

  return (
    <Paper>
      {isDesktop && (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: reportSummaryColumns,
            gap: 2,
            px: 2,
            py: 1,
            borderBottom: 1,
            borderColor: 'divider',
          }}
        >
          {headerLabels.map((label, index) => (
            <Typography
              key={index}
              component="span"
              variant="caption"
              color="textSecondary"
              sx={{ fontWeight: 600 }}
            >
              {label}
            </Typography>
          ))}
        </Box>
      )}
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {sortReports(reports).map((report) => (
          <Box
            component="li"
            key={report.id}
            sx={{
              px: 2,
              py: isDesktop ? 1 : 1.5,
              '& + &': { borderTop: 1, borderColor: 'divider' },
            }}
          >
            <ReportSummary
              orderNumber={report.orderNumber}
              orderDate={report.orderDate}
              managerName={report.managerName}
              managerUnknown={report.managerUnknown}
              status={report.status}
              cost={report.cost}
              href={report.href}
              variant={variant}
              idSlot={
                <IdField
                  value={report.id}
                  revealable
                  onCopied={onIdCopied}
                  onCopyError={onIdCopyError}
                />
              }
            />
          </Box>
        ))}
      </Box>
    </Paper>
  );
}

import PrintOutlined from '@mui/icons-material/PrintOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { LoadingIndicator } from '@/components/atoms';
import {
  IdField,
  ReportSummary,
  StateMessage,
  reportSummaryColumns,
  reportSummaryColumnsSelectable,
} from '@/components/molecules';
import { en } from '@/i18n/en';
import { formatDate } from '@/lib/format';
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
  /** Selected report ids (controlled). Ids that are not in `reports` are ignored. */
  selectedIds?: ReadonlySet<number>;
  /** Turns the selection on: a checkbox per report, "Select all" and the selection bar (D16). */
  onSelectedIdsChange?: (ids: Set<number>) => void;
  /** "Print selected", with the selected ids in the list's order (newest first). */
  onPrintSelected?: (orderedIds: number[]) => void;
  /** A PDF is being generated: "Print selected" is disabled. */
  printing?: boolean;
  /** More selected than this disables "Print selected" and shows the limit. */
  maxSelection?: number;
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

const noSelection: ReadonlySet<number> = new Set();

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
  selectedIds = noSelection,
  onSelectedIdsChange,
  onPrintSelected,
  printing = false,
  maxSelection,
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
  const sorted = sortReports(reports);

  const selectable = onSelectedIdsChange !== undefined;
  const selectedInOrder = sorted.filter((report) => selectedIds.has(report.id));
  const selectedCount = selectedInOrder.length;
  const allSelected = selectedCount === sorted.length;
  const someSelected = selectedCount > 0 && !allSelected;
  const tooMany = maxSelection !== undefined && selectedCount > maxSelection;
  const checkboxSize = isDesktop ? 'small' : 'medium';

  const toggleAll = () => {
    onSelectedIdsChange?.(allSelected ? new Set() : new Set(sorted.map((report) => report.id)));
  };
  const toggleOne = (id: number) => {
    const next = new Set(selectedInOrder.map((report) => report.id));
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onSelectedIdsChange?.(next);
  };

  const selectAll = (
    <Checkbox
      size={checkboxSize}
      checked={allSelected}
      indeterminate={someSelected}
      onChange={toggleAll}
      slotProps={{ input: { 'aria-label': en.list.report.selectAll } }}
    />
  );

  return (
    <Paper>
      {selectable && (
        <Box
          data-testid="report-selection-bar"
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            columnGap: 2,
            rowGap: 1,
            px: 2,
            py: 1,
            borderBottom: 1,
            borderColor: 'divider',
          }}
        >
          {/* Below md there is no header row, so "Select all" lives here. */}
          {!isDesktop && <Box sx={{ ml: -1 }}>{selectAll}</Box>}
          <Typography component="span" variant="body2" role="status">
            {en.list.report.selectedCount(selectedCount)}
          </Typography>
          {tooMany && (
            <Typography component="span" variant="body2" color="textSecondary">
              {en.list.report.tooMany(maxSelection)}
            </Typography>
          )}
          <Box sx={{ ml: 'auto' }}>
            <Button
              variant="contained"
              size="small"
              startIcon={<PrintOutlined />}
              disabled={selectedCount === 0 || printing || tooMany}
              onClick={() => onPrintSelected?.(selectedInOrder.map((report) => report.id))}
            >
              {en.list.report.printSelected}
            </Button>
          </Box>
        </Box>
      )}
      {isDesktop && (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: selectable ? reportSummaryColumnsSelectable : reportSummaryColumns,
            alignItems: selectable ? 'center' : undefined,
            gap: 2,
            px: 2,
            py: 1,
            borderBottom: 1,
            borderColor: 'divider',
          }}
        >
          {selectable && <Box>{selectAll}</Box>}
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
        {sorted.map((report) => (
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
              selectSlot={
                selectable ? (
                  <Checkbox
                    size={checkboxSize}
                    checked={selectedIds.has(report.id)}
                    onChange={() => toggleOne(report.id)}
                    slotProps={{
                      input: {
                        'aria-label': en.list.report.selectLabel(
                          report.orderNumber,
                          report.managerName,
                          formatDate(report.orderDate),
                        ),
                      },
                    }}
                  />
                ) : undefined
              }
            />
          </Box>
        ))}
      </Box>
    </Paper>
  );
}

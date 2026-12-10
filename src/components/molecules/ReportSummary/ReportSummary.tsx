import type { ReactNode } from 'react';
import ArrowForward from '@mui/icons-material/ArrowForward';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { DateText, MoneyText, PendingMark, StatusChip } from '@/components/atoms';
import { en } from '@/i18n/en';
import { formatDate } from '@/lib/format';
import type { ChangeOrderStatus, ReportCost } from '@/types';
import { reportSummaryColumns, reportSummaryColumnsSelectable } from './columns';

export interface ReportSummaryProps {
  orderNumber: number;
  orderDate: string;
  /** Already resolved by the page (including the "Employee #57" fallback). */
  managerName: string;
  /** `true`: the name is a fallback and shows in the secondary color. */
  managerUnknown?: boolean;
  status: ChangeOrderStatus;
  /** Cost cell, already resolved by the page with `toReportCost` (D4). */
  cost: ReportCost;
  /** The ID control (`<IdField …/>`), composed by the page or the organism. */
  idSlot: ReactNode;
  /** URL of the detail page. */
  href: string;
  /** `'row'` by default. The frame belongs to the organism. */
  variant?: 'row' | 'card';
  /**
   * The selection checkbox, composed by the organism. `row`: the first cell (use
   * `reportSummaryColumnsSelectable` for the header); `card`: top left, next to the manager.
   * Without it nothing changes.
   */
  selectSlot?: ReactNode;
}

export function ReportSummary({
  orderNumber,
  orderDate,
  managerName,
  managerUnknown = false,
  status,
  cost,
  idSlot,
  href,
  variant = 'row',
  selectSlot,
}: ReportSummaryProps) {
  const selectable = selectSlot !== undefined && selectSlot !== null;
  // A real link (<a href>): reload and open in a new tab work (D5).
  const open = (
    <Button
      size="small"
      variant="outlined"
      href={href}
      endIcon={<ArrowForward fontSize="small" />}
      aria-label={en.list.report.openLabel(managerName, formatDate(orderDate))}
    >
      {en.list.report.open}
    </Button>
  );
  const manager = (
    <Typography
      component="span"
      variant="body2"
      color={managerUnknown ? 'textSecondary' : undefined}
      sx={{ minWidth: 0, overflowWrap: 'anywhere' }}
    >
      {managerName}
    </Typography>
  );
  const date = <DateText value={orderDate} variant="body2" />;
  const statusChip = <StatusChip status={status} />;
  let costCell: ReactNode;
  if (cost.state === 'pending') {
    costCell = <PendingMark label={en.list.report.costPending} />;
  } else if (cost.state === 'costed') {
    costCell = <MoneyText value={cost.amount} variant="body2" />;
  } else {
    costCell = (
      <Typography component="span" variant="body2" color="textSecondary">
        {en.list.report.costNone}
      </Typography>
    );
  }

  if (variant === 'card') {
    return (
      <Box
        data-variant="card"
        sx={{
          display: 'grid',
          gridTemplateColumns: '1fr auto',
          alignItems: 'center',
          columnGap: 2,
          rowGap: 1,
          minWidth: 0,
        }}
      >
        {selectable ? (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, minWidth: 0 }}>
            {/* The checkbox's own padding is its touch target; this lines its box up with the text. */}
            <Box sx={{ flexShrink: 0, ml: -1 }}>{selectSlot}</Box>
            {manager}
          </Box>
        ) : (
          manager
        )}
        <Box sx={{ justifySelf: 'end' }}>{date}</Box>
        <Typography component="span" variant="body2">
          {`${en.list.report.orderNumber}${orderNumber}`}
        </Typography>
        <Box sx={{ justifySelf: 'end' }}>{statusChip}</Box>
        <Typography component="span" variant="body2" color="textSecondary">
          {en.list.report.cost}
        </Typography>
        <Box sx={{ justifySelf: 'end' }}>{costCell}</Box>
        <Box sx={{ minWidth: 0 }}>{idSlot}</Box>
        <Box sx={{ justifySelf: 'end' }}>{open}</Box>
      </Box>
    );
  }

  return (
    <Box
      data-variant="row"
      sx={{
        display: 'grid',
        gridTemplateColumns: selectable ? reportSummaryColumnsSelectable : reportSummaryColumns,
        alignItems: 'center',
        gap: 2,
        minWidth: 0,
      }}
    >
      {selectable && <Box>{selectSlot}</Box>}
      {manager}
      {date}
      <Typography component="span" variant="body2">
        {orderNumber}
      </Typography>
      <Box>{statusChip}</Box>
      <Box>{costCell}</Box>
      <Box sx={{ minWidth: 0 }}>{idSlot}</Box>
      <Box sx={{ justifySelf: 'end' }}>{open}</Box>
    </Box>
  );
}

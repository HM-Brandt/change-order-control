import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { DateText, MoneyText, StatusChip } from '@/components/atoms';
import { IdField, LabeledValue } from '@/components/molecules';
import { en } from '@/i18n/en';
import type { MoneyInput } from '@/lib/money';
import type { ChangeOrderStatus, Job } from '@/types';

export interface ChangeOrderHeaderProps {
  changeOrderId: number;
  orderNumber: number;
  status: ChangeOrderStatus;
  jobId: number;
  /** `null`: the job is not in the catalog (unknown job). */
  job: Pick<Job, 'number' | 'name' | 'address'> | null;
  /** Already resolved, including the "Employee #57" fallback. */
  managerName: string;
  managerUnknown?: boolean;
  /** `'YYYY-MM-DD'`. */
  orderDate: string;
  createdBy: string;
  /** `'YYYY-MM-DDTHH:mm:ss'`. */
  createdAt: string;
  /** Order total; the page decides which value it passes. */
  amount: MoneyInput;
  onIdCopied?: () => void;
  onIdCopyError?: (error: unknown) => void;
}

/** A job that exists but has no name is titled by its number, not as "Unknown job". */
function resolveTitle(job: ChangeOrderHeaderProps['job'], jobId: number): string {
  if (job === null) return en.list.unknownJob;
  const name = job.name?.trim();
  if (name) return name;
  const number = job.number?.trim();
  return en.detail.jobTitleFallback(number || String(jobId));
}

/** Read-only header of the detail. The title is the job: `orderNumber` is often 0 in real data. */
export function ChangeOrderHeader({
  changeOrderId,
  orderNumber,
  status,
  jobId,
  job,
  managerName,
  managerUnknown = false,
  orderDate,
  createdBy,
  createdAt,
  amount,
  onIdCopied,
  onIdCopyError,
}: ChangeOrderHeaderProps) {
  const title = resolveTitle(job, jobId);
  const jobNumber = job === null ? en.list.unknownJobId(jobId) : job.number;

  return (
    <Paper sx={{ p: { xs: 2, md: 3 } }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
        <Typography component="h1" variant="h1" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
          {title}
        </Typography>
        <StatusChip status={status} />
      </Box>
      <Box
        component="dl"
        sx={{
          m: 0,
          mt: 2,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
          columnGap: 2,
          rowGap: 1.5,
          // The second pair is the address: long values get two columns once there is room.
          '& > :nth-of-type(2)': { gridColumn: { sm: 'span 2' } },
        }}
      >
        <LabeledValue label={en.list.columns.jobNumber}>{jobNumber}</LabeledValue>
        <LabeledValue label={en.list.columns.address}>{job?.address}</LabeledValue>
        <LabeledValue label={en.detail.orderNumber}>{orderNumber}</LabeledValue>
        <LabeledValue label={en.detail.orderDate}>
          <DateText value={orderDate} />
        </LabeledValue>
        <LabeledValue label={en.detail.manager}>
          {managerUnknown ? (
            <Box component="span" sx={{ color: 'text.secondary' }}>
              {managerName}
            </Box>
          ) : (
            managerName
          )}
        </LabeledValue>
        <LabeledValue label={en.detail.createdBy}>{createdBy}</LabeledValue>
        <LabeledValue label={en.detail.createdAt}>
          <DateText value={createdAt} withTime />
        </LabeledValue>
        <LabeledValue label={en.detail.orderTotal}>
          <MoneyText value={amount} strong />
        </LabeledValue>
        <LabeledValue label={en.detail.id}>
          <IdField
            value={changeOrderId}
            revealable={false}
            onCopied={onIdCopied}
            onCopyError={onIdCopyError}
          />
        </LabeledValue>
      </Box>
    </Paper>
  );
}

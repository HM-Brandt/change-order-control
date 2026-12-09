import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { CountBadge } from '@/components/atoms';
import { en } from '@/i18n/en';
import type { Job } from '@/types';
import { jobSummaryColumns } from './columns';

export interface JobSummaryProps {
  jobId: number;
  /** `null`: the job is not in the catalog (unknown job). */
  job: Pick<Job, 'number' | 'name' | 'address'> | null;
  reportCount: number;
  pendingCount: number;
  /** `'row'` by default. The frame (Paper, Accordion) belongs to the organism. */
  variant?: 'row' | 'card';
}

function orEmpty(value: string | null): string {
  return value ? value : en.common.emptyValue;
}

export function JobSummary({
  jobId,
  job,
  reportCount,
  pendingCount,
  variant = 'row',
}: JobSummaryProps) {
  const unknown = job === null;
  const number = unknown ? en.list.unknownJobId(jobId) : orEmpty(job.number);
  const name = unknown ? en.list.unknownJob : orEmpty(job.name);
  const address = unknown ? en.common.emptyValue : orEmpty(job.address);
  const textColor = unknown ? 'textSecondary' : undefined;

  const reports = (
    <Typography component="span" variant="body2" color="textSecondary">
      {en.list.reportCount(reportCount)}
    </Typography>
  );
  const badge = (
    <CountBadge
      count={pendingCount}
      label={en.list.pendingCosts(pendingCount)}
      zeroLabel={en.list.allCosted}
    />
  );

  if (variant === 'card') {
    return (
      <Box
        data-variant="card"
        sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, minWidth: 0 }}
      >
        <Typography component="span" variant="h6" color={textColor}>
          {unknown ? number : `${en.list.columns.jobNumber}${number}`}
        </Typography>
        <Typography
          component="span"
          variant="body1"
          color={textColor}
          sx={{ fontWeight: 500, overflowWrap: 'anywhere' }}
        >
          {name}
        </Typography>
        <Typography
          component="span"
          variant="body2"
          color="textSecondary"
          sx={{ minWidth: 0, overflowWrap: 'anywhere' }}
        >
          {address}
        </Typography>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1,
            mt: 0.5,
          }}
        >
          {reports}
          {badge}
        </Box>
      </Box>
    );
  }

  return (
    <Box
      data-variant="row"
      sx={{
        display: 'grid',
        gridTemplateColumns: jobSummaryColumns,
        alignItems: 'center',
        gap: 2,
        minWidth: 0,
      }}
    >
      <Typography component="span" variant="body2" color={textColor} sx={{ fontWeight: 600 }}>
        {number}
      </Typography>
      <Typography component="span" variant="body2" color={textColor} sx={{ minWidth: 0 }}>
        {name}
      </Typography>
      <Typography
        component="span"
        variant="body2"
        color="textSecondary"
        noWrap
        title={unknown ? undefined : address}
        sx={{ minWidth: 0 }}
      >
        {address}
      </Typography>
      {reports}
      <Box sx={{ display: 'flex', minWidth: 0 }}>{badge}</Box>
    </Box>
  );
}

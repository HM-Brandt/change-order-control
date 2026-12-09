import { useId, type ReactNode } from 'react';
import ExpandMore from '@mui/icons-material/ExpandMore';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { JobSummary, jobSummaryColumns } from '@/components/molecules';
import { en } from '@/i18n/en';
import type { Job } from '@/types';
import { useIsDesktop } from '../useIsDesktop';

export interface JobAccordionItem {
  jobId: number;
  /** `null`: the job is not in the catalog (unknown job). */
  job: Pick<Job, 'number' | 'name' | 'address'> | null;
  reportCount: number;
  pendingCount: number;
}

export interface JobAccordionListProps {
  items: JobAccordionItem[];
  /** Controlled; the page reads it from `?job=` (9.4). */
  expandedJobId: number | null;
  /** The page decides whether to open or close and writes the URL. */
  onToggle: (jobId: number) => void;
  /** Content of the expanded job; the page passes JobReportsSection (D15). */
  renderExpanded: (jobId: number) => ReactNode;
}

// Touch rows (plan 01): 44 px from md, 48 px below.
const SUMMARY_MIN_HEIGHT = { xs: 48, md: 44 };
// Width of the chevron column, shared by the header row and each summary.
const CHEVRON_COLUMN = '40px';
// Gap of JobSummary's row grid (gap 2); the header and the summary use it too.
const SUMMARY_GAP = 2;

const headerLabels = [
  en.list.columns.jobNumber,
  en.list.columns.jobName,
  en.list.columns.address,
  en.list.columns.reports,
  en.list.columns.pendingCosts,
];

export function JobAccordionList({
  items,
  expandedJobId,
  onToggle,
  renderExpanded,
}: JobAccordionListProps) {
  const isDesktop = useIsDesktop();
  const baseId = useId();

  if (items.length === 0) return null;

  const variant = isDesktop ? 'row' : 'card';

  const accordions = items.map((item) => {
    const expanded = expandedJobId === item.jobId;
    const summaryId = `${baseId}-job-${item.jobId}-summary`;
    const detailsId = `${baseId}-job-${item.jobId}-details`;
    return (
      <Accordion
        key={item.jobId}
        expanded={expanded}
        onChange={() => onToggle(item.jobId)}
        disableGutters
        square={!isDesktop}
        slotProps={{ transition: { unmountOnExit: true } }}
        sx={[
          {
            '&::before': { display: 'none' },
            // The expanded job and its reports share the sunken road-base surface.
            '&.Mui-expanded': { bgcolor: 'background.default' },
          },
          isDesktop ? { border: 0, borderTop: 1, borderColor: 'divider' } : { borderRadius: 1 },
        ]}
      >
        <AccordionSummary
          id={summaryId}
          aria-controls={detailsId}
          expandIcon={<ExpandMore />}
          sx={{
            minHeight: SUMMARY_MIN_HEIGHT,
            gap: SUMMARY_GAP,
            '& .MuiAccordionSummary-content': { minWidth: 0 },
            '& .MuiAccordionSummary-expandIconWrapper': {
              width: CHEVRON_COLUMN,
              justifyContent: 'center',
              flexShrink: 0,
            },
          }}
        >
          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
            <JobSummary
              jobId={item.jobId}
              job={item.job}
              reportCount={item.reportCount}
              pendingCount={item.pendingCount}
              variant={variant}
            />
          </Box>
        </AccordionSummary>
        {/* No indent: same horizontal padding as the summary, so the reports sheet fits from md. */}
        <AccordionDetails sx={isDesktop ? { px: 2, py: 2 } : { p: 1.5 }}>
          {expanded && renderExpanded(item.jobId)}
        </AccordionDetails>
      </Accordion>
    );
  });

  if (!isDesktop) {
    return (
      <Stack component="section" aria-label={en.list.jobsLabel} spacing={1.5}>
        {accordions}
      </Stack>
    );
  }

  return (
    <Paper component="section" aria-label={en.list.jobsLabel}>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: `${jobSummaryColumns} ${CHEVRON_COLUMN}`,
          gap: SUMMARY_GAP,
          px: 2,
          py: 1,
          bgcolor: 'background.default',
          borderTopLeftRadius: 'inherit',
          borderTopRightRadius: 'inherit',
        }}
      >
        {headerLabels.map((label) => (
          <Typography
            key={label}
            component="span"
            variant="caption"
            color="textSecondary"
            sx={{ fontWeight: 600 }}
          >
            {label}
          </Typography>
        ))}
      </Box>
      {accordions}
    </Paper>
  );
}

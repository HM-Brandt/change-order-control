import { useMemo, type ReactNode } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { LoadingIndicator } from '@/components/atoms';
import { ListLayout } from '@/components/layouts';
import { SearchField, StateMessage } from '@/components/molecules';
import { JobAccordionList, type JobAccordionItem } from '@/components/organisms';
import { filterJobRows, useJobRows } from '@/data';
import { en } from '@/i18n/en';
import { useIdCopyFeedback } from '@/pages/shared/useIdCopyFeedback';
import { usePrintPdf } from '@/pages/shared/usePrintPdf';
import { JobReportsSection } from './JobReportsSection';
import { useListUrlState } from './useListUrlState';

export function ChangeOrderListPage() {
  const { rows, employeeName, isKnownEmployee, isLoading, isError, refetch } = useJobRows();
  const { query, setQuery, expandedJobId, toggleJob } = useListUrlState();
  const { onIdCopied, onIdCopyError, snackbar } = useIdCopyFeedback();
  const { print, printing, snackbar: printSnackbar } = usePrintPdf();

  // The job of each row, for the PDF's job number and name (D16).
  const jobById = useMemo(() => new Map(rows.map((row) => [row.jobId, row.job])), [rows]);

  const filtered = useMemo(() => filterJobRows(rows, query), [rows, query]);
  const items = useMemo<JobAccordionItem[]>(
    () =>
      filtered.map((row) => ({
        jobId: row.jobId,
        job: row.job,
        reportCount: row.total,
        pendingCount: row.uncostedFinalized,
      })),
    [filtered],
  );

  let content: ReactNode;
  if (isLoading) {
    content = <LoadingIndicator label={en.list.loadingJobs} showLabel />;
  } else if (isError) {
    content = (
      <StateMessage
        tone="error"
        title={en.list.loadError}
        description={en.list.reportsErrorHint}
        onAction={refetch}
      />
    );
  } else if (rows.length === 0) {
    content = <StateMessage tone="empty" title={en.list.noChangeOrders} />;
  } else if (filtered.length === 0) {
    content = (
      <StateMessage
        tone="empty"
        title={en.list.noMatches}
        description={en.list.noMatchesHint(query)}
        actionLabel={en.common.clearSearch}
        onAction={() => setQuery('')}
      />
    );
  } else {
    content = (
      <JobAccordionList
        items={items}
        expandedJobId={expandedJobId}
        onToggle={toggleJob}
        renderExpanded={(jobId) => (
          <JobReportsSection
            jobId={jobId}
            job={jobById.get(jobId) ?? null}
            employeeName={employeeName}
            isKnownEmployee={isKnownEmployee}
            onIdCopied={onIdCopied}
            onIdCopyError={onIdCopyError}
            onPrint={print}
            printing={printing}
          />
        )}
      />
    );
  }

  return (
    <>
      <ListLayout
        toolbar={
          <>
            <Typography variant="h1">{en.list.title}</Typography>
            {/* Rendered in every state, so the field keeps its focus when the content changes. */}
            <Box sx={{ width: { xs: '100%', sm: 320 } }}>
              <SearchField
                label={en.list.searchLabel}
                placeholder={en.list.searchPlaceholder}
                value={query}
                onChange={setQuery}
              />
            </Box>
          </>
        }
        content={content}
      />
      {snackbar}
      {printSnackbar}
    </>
  );
}

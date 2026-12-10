import { useId, useState, type ReactNode } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useParams } from 'react-router';
import { LoadingIndicator } from '@/components/atoms';
import { CenteredLayout, DetailLayout } from '@/components/layouts';
import { ConfirmDialog, StateMessage } from '@/components/molecules';
import { ChangeOrderHeader, SignatureList, TaskDetailsCard } from '@/components/organisms';
import { toPdfReportItem } from '@/data';
import { en } from '@/i18n/en';
import { useIdCopyFeedback } from '@/pages/shared/useIdCopyFeedback';
import { usePrintPdf } from '@/pages/shared/usePrintPdf';
import { BackToJobsLink } from './BackToJobsLink';
import { CostsSection } from './CostsSection';
import { PrintButton } from './PrintButton';
import { useChangeOrderDetail } from './useChangeOrderDetail';

/** Only plain digits are an id: "abc", "1e3" or "-1" are "not found" without a request. */
function parseId(raw: string | undefined): number | null {
  if (raw === undefined || !/^\d+$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) ? id : null;
}

interface DetailSectionProps {
  title: string;
  children: ReactNode;
}

function DetailSection({ title, children }: DetailSectionProps) {
  const titleId = useId();
  return (
    <Box component="section" aria-labelledby={titleId}>
      <Typography id={titleId} component="h2" variant="h3" sx={{ mb: 1.5 }}>
        {title}
      </Typography>
      <Stack spacing={2}>{children}</Stack>
    </Box>
  );
}

export function ChangeOrderDetailPage() {
  const { id: rawId } = useParams();
  const detail = useChangeOrderDetail(parseId(rawId));
  const { onIdCopied, onIdCopyError, snackbar } = useIdCopyFeedback();
  const { print, printing, snackbar: printSnackbar } = usePrintPdf();
  // "Print" with unsaved costs asks first: the PDF shows the last saved version (D16).
  const [confirmPrintOpen, setConfirmPrintOpen] = useState(false);

  let content: ReactNode;
  if (detail.status === 'loading') {
    content = (
      <CenteredLayout>
        <LoadingIndicator label={en.detail.loading} showLabel />
      </CenteredLayout>
    );
  } else if (detail.status === 'not-found') {
    content = (
      <CenteredLayout>
        <Stack spacing={2}>
          <StateMessage
            tone="error"
            title={en.detail.notFound}
            description={en.detail.notFoundHint}
          />
          <Box>
            <BackToJobsLink />
          </Box>
        </Stack>
      </CenteredLayout>
    );
  } else if (detail.status === 'error') {
    content = (
      <CenteredLayout>
        <Stack spacing={2}>
          <StateMessage
            tone="error"
            title={en.detail.loadError}
            description={en.detail.loadErrorHint}
            onAction={detail.retry}
          />
          <Box>
            <BackToJobsLink />
          </Box>
        </Stack>
      </CenteredLayout>
    );
  } else {
    const { changeOrder: co, job, managerName, managerUnknown } = detail;
    // Called straight from a click (Print or Print anyway), so the new tab is not blocked.
    const printOrder = () =>
      print([toPdfReportItem({ changeOrderId: co.id, job, managerName, managerUnknown })]);
    content = (
      <>
        <CostsSection key={co.id} changeOrder={co}>
          {({ costs, footer, draftAlert, dirty }) => (
            <DetailLayout
              back={
                <Stack
                  direction="row"
                  spacing={2}
                  sx={{ justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <BackToJobsLink />
                  <PrintButton
                    label={en.print.print}
                    ariaLabel={en.print.printLabel(co.orderNumber)}
                    printing={printing}
                    onClick={() => (dirty ? setConfirmPrintOpen(true) : printOrder())}
                  />
                </Stack>
              }
              header={
                <Stack spacing={2}>
                  {draftAlert}
                  <ChangeOrderHeader
                    changeOrderId={co.id}
                    orderNumber={co.orderNumber}
                    status={co.orderStatus}
                    jobId={co.jobId}
                    job={job}
                    managerName={managerName}
                    managerUnknown={managerUnknown}
                    orderDate={co.orderDate}
                    createdBy={co.createdBy}
                    createdAt={co.createdAt}
                    amount={co.amount}
                    onIdCopied={onIdCopied}
                    onIdCopyError={onIdCopyError}
                  />
                </Stack>
              }
              sections={
                <>
                  <DetailSection title={en.detail.tasksTitle}>
                    {co.tasks.length === 0 ? (
                      <StateMessage tone="empty" title={en.detail.noTasks} />
                    ) : (
                      co.tasks.map((task) => <TaskDetailsCard key={task.id} task={task} />)
                    )}
                  </DetailSection>
                  {costs && <DetailSection title={en.costs.sectionTitle}>{costs}</DetailSection>}
                  <DetailSection title={en.detail.signaturesTitle}>
                    <SignatureList signatures={co.signatures} />
                  </DetailSection>
                </>
              }
              footer={footer}
            />
          )}
        </CostsSection>
        <ConfirmDialog
          open={confirmPrintOpen}
          title={en.print.unsavedTitle}
          message={en.print.unsavedBody}
          confirmLabel={en.print.unsavedConfirm}
          cancelLabel={en.print.unsavedCancel}
          onConfirm={() => {
            setConfirmPrintOpen(false);
            printOrder();
          }}
          onCancel={() => setConfirmPrintOpen(false)}
        />
      </>
    );
  }

  return (
    <>
      {content}
      {snackbar}
      {printSnackbar}
    </>
  );
}

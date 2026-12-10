import { useState } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import {
  CostActionsBar,
  CostAdjustmentEditor,
  JobAccordionList,
  ReportList,
  TaskCostEditor,
  type CostFormLine,
  type CostFormValues,
} from '@/components/organisms';
import { DevLoginForm, type DevLoginFormProps } from '@/components/organisms/DevLoginForm';
import { lineTotal, orderTotals, sumTotals } from '@/lib/money';
import { catalogText } from '../text';
import { demoJobs, demoReports, unknownManagerReports } from './organismData';

// Interactive wrappers: the organisms are controlled, so the catalog keeps their state here.

const { dummy } = catalogText.organisms;

export function DevLoginFormDemo(props: Omit<DevLoginFormProps, 'onSubmit'>) {
  const [lastEmail, setLastEmail] = useState('');
  return (
    <Stack spacing={1.5} sx={{ alignItems: 'flex-start' }}>
      <DevLoginForm {...props} onSubmit={(values) => setLastEmail(values.email)} />
      {lastEmail && (
        <Typography variant="caption" color="textSecondary" role="status">
          {dummy.lastSubmit(lastEmail)}
        </Typography>
      )}
    </Stack>
  );
}

interface ReportListSelectionDemoProps {
  /** Ids selected at first. */
  initialIds: number[];
  maxSelection?: number;
}

/** Selection on: the checkboxes change it, and "Print selected" shows the ids it would print. */
export function ReportListSelectionDemo({
  initialIds,
  maxSelection,
}: ReportListSelectionDemoProps) {
  const [selectedIds, setSelectedIds] = useState<Set<number>>(() => new Set(initialIds));
  const [printedIds, setPrintedIds] = useState<number[] | null>(null);
  return (
    <Stack spacing={1.5}>
      <ReportList
        status="success"
        reports={demoReports}
        selectedIds={selectedIds}
        onSelectedIdsChange={setSelectedIds}
        onPrintSelected={setPrintedIds}
        maxSelection={maxSelection}
      />
      {printedIds && (
        <Typography variant="caption" color="textSecondary" role="status">
          {dummy.lastPrint(printedIds)}
        </Typography>
      )}
    </Stack>
  );
}

/** Starts in error; Retry loads the reports. */
export function ReportListRetryDemo() {
  const [status, setStatus] = useState<'error' | 'success'>('error');
  return <ReportList status={status} reports={demoReports} onRetry={() => setStatus('success')} />;
}

function renderJobReports(jobId: number) {
  switch (jobId) {
    case 12:
      return <ReportList status="loading" />;
    case 15:
      return <ReportListRetryDemo />;
    case 8:
      return <ReportList status="success" reports={unknownManagerReports} />;
    default:
      return <ReportList status="success" reports={demoReports} />;
  }
}

export function JobAccordionListDemo() {
  const [expandedJobId, setExpandedJobId] = useState<number | null>(null);
  return (
    <JobAccordionList
      items={demoJobs}
      expandedJobId={expandedJobId}
      onToggle={(jobId) => setExpandedJobId((current) => (current === jobId ? null : jobId))}
      renderExpanded={renderJobReports}
    />
  );
}

interface TaskCostEditorDemoProps {
  lines?: CostFormLine[];
  readOnly?: boolean;
}

/** A form of its own with one task, wired to a CostActionsBar like the detail page does. */
export function TaskCostEditorDemo({ lines = [], readOnly = false }: TaskCostEditorDemoProps) {
  const methods = useForm<CostFormValues>({
    defaultValues: { tasks: [{ taskId: 19, lines }], adjustmentPercent: '', adjustmentLabel: '' },
  });
  const { control, formState, reset, handleSubmit } = methods;
  const tasks = useWatch({ control, name: 'tasks' });
  const total = sumTotals(
    (tasks ?? []).flatMap((task) => (task.lines ?? []).map((line) => lineTotal(line))),
  );

  return (
    <FormProvider {...methods}>
      <Stack spacing={2}>
        <TaskCostEditor taskIndex={0} taskId={19} taskName={dummy.taskName} readOnly={readOnly} />
        <Box>
          <CostActionsBar
            total={total}
            dirty={formState.isDirty}
            readOnly={readOnly}
            // "Saving" here just makes the current values the new baseline.
            onSave={() => void handleSubmit((values) => reset(values))()}
            onDiscard={() => reset()}
          />
        </Box>
      </Stack>
    </FormProvider>
  );
}

interface CostAdjustmentEditorDemoProps {
  /** Lines of task 19: their sum is the subtotal. */
  lines: CostFormLine[];
  adjustmentPercent?: string;
  adjustmentLabel?: string;
  readOnly?: boolean;
}

/** A form of its own with one task's lines, the order summary and a CostActionsBar, like the page. */
export function CostAdjustmentEditorDemo({
  lines,
  adjustmentPercent = '',
  adjustmentLabel = '',
  readOnly = false,
}: CostAdjustmentEditorDemoProps) {
  const methods = useForm<CostFormValues>({
    defaultValues: { tasks: [{ taskId: 19, lines }], adjustmentPercent, adjustmentLabel },
  });
  const { control, formState, reset, handleSubmit } = methods;
  const tasks = useWatch({ control, name: 'tasks' });
  const percent = useWatch({ control, name: 'adjustmentPercent' });
  const subtotal = sumTotals(
    (tasks ?? []).flatMap((task) => (task.lines ?? []).map((line) => lineTotal(line))),
  );
  const { adjustment, total } = orderTotals({ subtotal, percent });

  return (
    <FormProvider {...methods}>
      <Stack spacing={2}>
        <CostAdjustmentEditor
          subtotal={subtotal}
          adjustment={adjustment}
          total={total}
          readOnly={readOnly}
        />
        <Box>
          <CostActionsBar
            total={total}
            dirty={formState.isDirty}
            readOnly={readOnly}
            onSave={() => void handleSubmit((values) => reset(values))()}
            onDiscard={() => reset()}
          />
        </Box>
      </Stack>
    </FormProvider>
  );
}

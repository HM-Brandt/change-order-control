import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import Stack from '@mui/material/Stack';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import { ApiError } from '@/api';
import { onSessionEnding } from '@/auth';
import { LoadingIndicator } from '@/components/atoms';
import { ActionAlert, StateMessage } from '@/components/molecules';
import {
  CostActionsBar,
  CostAdjustmentEditor,
  TaskCostEditor,
  type CostFormValues,
} from '@/components/organisms';
import { useCosts, useSaveCosts } from '@/data';
import { en } from '@/i18n/en';
import { formatDateTime } from '@/lib/format';
import { lineTotal, orderTotals, sumTotals } from '@/lib/money';
import type { ChangeOrderCosts, ChangeOrderResponseDTO } from '@/types';
import { clearCostDraft, loadCostDraft, saveCostDraft } from './costDraft';
import { mergeDraft, toFormValues, toSaveRequest } from './costFormMapping';
import { costFormSchema } from './costSchema';
import { useCostsFeedback } from './useCostsFeedback';
import { useUnsavedChangesGuard } from './useUnsavedChangesGuard';

export interface CostsSlots {
  /** Content of the "Costs" section; null = no section (order without tasks). */
  costs: ReactNode | null;
  /** The CostActionsBar; undefined while loading, on error or without tasks. */
  footer?: ReactNode;
  /** The "Unsaved draft found" ActionAlert, for the header slot; null if none. */
  draftAlert: ReactNode | null;
  /** The form has unsaved changes; always `false` while loading, on error or without tasks. */
  dirty: boolean;
}

export interface CostsSectionProps {
  changeOrder: ChangeOrderResponseDTO;
  /** The costs form spans two DetailLayout slots (sections and footer), so it wraps the layout. */
  children: (slots: CostsSlots) => ReactNode;
}

/**
 * The drafts store an ISO instant (`toISOString()`, UTC); formatDateTime prints the wall-clock time
 * it is given, so the instant is turned into the user's local time first.
 */
function formatSavedAt(savedAt: string): string {
  const date = new Date(savedAt);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (value: number, length = 2) => String(value).padStart(length, '0');
  return formatDateTime(
    `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
      `T${pad(date.getHours())}:${pad(date.getMinutes())}`,
  );
}

function saveErrorMessage(error: unknown): string {
  const status = error instanceof ApiError ? error.status : null;
  if (status === 409) return en.costs.saveError.notFinalized;
  if (status === 400) return en.costs.saveError.invalid;
  return en.costs.saveError.generic;
}

interface CostsFormProps extends CostsSectionProps {
  initialCosts: ChangeOrderCosts;
}

/** The loaded form: one TaskCostEditor per task, the live total, saving and drafts (11.2–11.6). */
function CostsForm({ changeOrder: co, initialCosts, children }: CostsFormProps) {
  const readOnly = co.orderStatus !== 'FINALIZED';
  // The costs are read only on mount: background refetches never overwrite the user's edits.
  const [initialValues] = useState(() => toFormValues(co.tasks, initialCosts));
  const form = useForm<CostFormValues>({
    defaultValues: initialValues,
    resolver: zodResolver(costFormSchema),
    mode: 'onSubmit',
  });
  const { control, getValues, handleSubmit, reset } = form;
  const { isDirty } = form.formState;

  const tasks = useWatch({ control, name: 'tasks' });
  // The adjustment's name is not needed here: CostAdjustmentEditor reads it through its controller.
  const adjustmentPercent = useWatch({ control, name: 'adjustmentPercent' });
  const subtotal = sumTotals(
    (tasks ?? []).map((task) => sumTotals((task.lines ?? []).map(lineTotal))),
  );
  // One source for the summary and the CostActionsBar: total = subtotal + adjustment (D9).
  const { adjustment, total } = orderTotals({ subtotal, percent: adjustmentPercent });

  const save = useSaveCosts({ changeOrderId: co.id, jobId: co.jobId });
  const { show, snackbar } = useCostsFeedback();

  // Read-only orders never offer, keep or clear a draft.
  const [draft, setDraft] = useState(() => (readOnly ? null : loadCostDraft(co.id)));
  const [sessionEnded, setSessionEnded] = useState(false);

  // `session-ending` arrives outside React's render, so the listener reads the latest isDirty here.
  const isDirtyRef = useRef(isDirty);
  useEffect(() => {
    isDirtyRef.current = isDirty;
  }, [isDirty]);

  useEffect(() => {
    if (readOnly) return;
    // endSession emits before clearing the tokens, so the page is still mounted here (D11).
    return onSessionEnding(() => {
      if (!isDirtyRef.current) return;
      saveCostDraft(co.id, getValues());
      setSessionEnded(true);
    });
  }, [co.id, getValues, readOnly]);

  const leaveDialog = useUnsavedChangesGuard({
    // Once the session ended the draft is already saved: leaving for the login asks nothing.
    when: isDirty && !sessionEnded,
    onLeave: () => clearCostDraft(co.id),
  });

  const submit = handleSubmit(async (values) => {
    try {
      const response = await save.mutateAsync(toSaveRequest(values));
      // The form shows what the server returned and is clean again.
      reset(toFormValues(co.tasks, response));
      clearCostDraft(co.id);
      setDraft(null);
      show(en.costs.saved, 'success');
    } catch (error) {
      // The edits stay in the form so the user can retry.
      show(saveErrorMessage(error), 'error');
    }
  });

  const onDiscard = () => {
    // Back to the defaultValues, which are always the last saved costs.
    reset();
    clearCostDraft(co.id);
    setDraft(null);
    show(en.costs.discarded, 'success');
  };

  const onRestoreDraft = useCallback(() => {
    if (draft === null) return;
    // keepDefaultValues: the saved costs stay the baseline, so the draft's lines count as
    // unsaved changes. The draft stays in localStorage until the costs are saved or discarded.
    reset(mergeDraft(getValues(), draft.values), { keepDefaultValues: true });
    setDraft(null);
    show(en.costs.draft.restored, 'success');
  }, [draft, getValues, reset, show]);

  const onDiscardDraft = useCallback(() => {
    clearCostDraft(co.id);
    setDraft(null);
    show(en.costs.draft.discarded, 'success');
  }, [co.id, show]);

  const savedAt = draft === null ? '' : formatSavedAt(draft.savedAt);
  const draftAlert =
    draft === null ? null : (
      <ActionAlert
        severity="warning"
        title={en.costs.draft.title}
        description={savedAt ? en.costs.draft.savedAt(savedAt) : undefined}
        actions={[
          { label: en.costs.draft.discard, onClick: onDiscardDraft },
          { label: en.costs.draft.restore, onClick: onRestoreDraft, primary: true },
        ]}
      />
    );

  const costs = (
    <Stack spacing={2}>
      {readOnly && (
        <ActionAlert
          severity="info"
          title={en.costs.readOnlyTitle}
          description={en.costs.readOnlyMessage}
        />
      )}
      {co.tasks.map((task, index) => (
        <TaskCostEditor
          key={task.id}
          taskIndex={index}
          taskId={task.id}
          taskName={task.taskName}
          readOnly={readOnly}
        />
      ))}
      <CostAdjustmentEditor
        subtotal={subtotal}
        adjustment={adjustment}
        total={total}
        readOnly={readOnly}
      />
    </Stack>
  );

  const footer = (
    <CostActionsBar
      total={total}
      dirty={isDirty}
      saving={save.isPending}
      readOnly={readOnly}
      onSave={() => {
        // Invalid values: handleSubmit marks every field and focuses the first, sending nothing.
        void submit();
      }}
      onDiscard={onDiscard}
    />
  );

  return (
    <FormProvider {...form}>
      {children({ costs, footer, draftAlert, dirty: isDirty })}
      {leaveDialog}
      {snackbar}
    </FormProvider>
  );
}

/**
 * Loads the order's costs and hands the page the "Costs" section, the CostActionsBar footer and
 * the draft alert as slots (11.1–11.6). An order without tasks has no costs at all.
 */
export function CostsSection({ changeOrder: co, children }: CostsSectionProps) {
  const hasTasks = co.tasks.length > 0;
  const costs = useCosts(co.id, { enabled: hasTasks });

  if (!hasTasks) return children({ costs: null, draftAlert: null, dirty: false });

  if (costs.data !== undefined) {
    return (
      <CostsForm changeOrder={co} initialCosts={costs.data}>
        {children}
      </CostsForm>
    );
  }

  let content: ReactNode;
  if (costs.isError) {
    // A 404 means the backend has not published /costs yet: retrying would not help.
    content =
      costs.error instanceof ApiError && costs.error.status === 404 ? (
        <StateMessage tone="error" title={en.costs.notAvailable} />
      ) : (
        <StateMessage
          tone="error"
          title={en.costs.loadError}
          description={en.costs.loadErrorHint}
          onAction={() => void costs.refetch()}
        />
      );
  } else {
    content = <LoadingIndicator label={en.costs.loading} showLabel />;
  }
  return children({ costs: content, draftAlert: null, dirty: false });
}

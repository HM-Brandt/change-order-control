import type Big from 'big.js';
import type { CostFormLine, CostFormValues } from '@/components/organisms';
import { toBig } from '@/lib/money';
import type { CostDraftValues } from './costSchema';
import type {
  ChangeOrderCosts,
  ChangeOrderTask,
  CostCategory,
  CostLine,
  CostLineInput,
  SaveCostsRequest,
} from '@/types';

function toFormLine(line: CostLine): CostFormLine {
  return {
    lineId: line.id,
    category: line.category,
    description: line.description ?? '',
    quantity: toBig(line.quantity)?.toString() ?? '',
    hours: toBig(line.hours)?.toString() ?? '',
    rate: toBig(line.rate)?.toFixed(2) ?? '',
  };
}

/**
 * The form values of the order's tasks, in the order's order. A task without costs gets
 * `lines: []`; costs of tasks that are not in the order are ignored.
 */
export function toFormValues(tasks: ChangeOrderTask[], costs: ChangeOrderCosts): CostFormValues {
  const costsByTask = new Map(costs.tasks.map((task) => [task.taskId, task]));
  // Read defensively: a backend without the adjustment yet (D7) leaves both fields out.
  const percent = toBig(costs.adjustmentPercent ?? 0);
  return {
    tasks: tasks.map((task) => ({
      taskId: task.id,
      lines: (costsByTask.get(task.id)?.lines ?? []).map(toFormLine),
    })),
    // 0 shows as an empty field: blank means "no adjustment".
    adjustmentPercent: percent === null || percent.eq(0) ? '' : percent.toString(),
    adjustmentLabel: costs.adjustmentLabel ?? '',
  };
}

// Only called with values that passed costFormSchema, so a missing value is a programming error.
function requireBig(value: string, field: string): Big {
  const parsed = toBig(value);
  if (parsed === null) throw new Error(`Invalid ${field} "${value}": validate with costFormSchema`);
  return parsed;
}

function requireCategory(category: CostCategory | ''): CostCategory {
  if (category === '') throw new Error('Missing category: validate with costFormSchema');
  return category;
}

function toLineInput(line: CostFormLine): CostLineInput {
  const description = line.description.trim();
  return {
    id: line.lineId,
    category: requireCategory(line.category),
    description: description === '' ? null : description,
    quantity: Number(requireBig(line.quantity, 'quantity').toString()),
    hours: line.hours.trim() === '' ? null : Number(requireBig(line.hours, 'hours').toString()),
    rate: Number(requireBig(line.rate, 'rate').toFixed(2)),
  };
}

/** The PUT body: every task, even those without lines, the adjustment and never any total (D7). */
export function toSaveRequest(values: CostFormValues): SaveCostsRequest {
  const percent =
    values.adjustmentPercent.trim() === ''
      ? 0
      : Number(requireBig(values.adjustmentPercent, 'adjustmentPercent').toFixed(2));
  return {
    adjustmentPercent: percent,
    // With 0 % the name is not saved (D7).
    adjustmentLabel: percent === 0 ? null : values.adjustmentLabel.trim(),
    tasks: values.tasks.map((task) => ({
      taskId: task.taskId,
      lines: task.lines.map(toLineInput),
    })),
  };
}

/**
 * The draft's lines over `base`, task by task. Tasks of `base` without a draft keep their lines,
 * and draft tasks that are no longer in the order are dropped. A draft saved before the adjustment
 * existed keeps the adjustment of `base`.
 */
export function mergeDraft(base: CostFormValues, draft: CostDraftValues): CostFormValues {
  const draftByTask = new Map(draft.tasks.map((task) => [task.taskId, task.lines]));
  return {
    tasks: base.tasks.map((task) => ({
      taskId: task.taskId,
      lines: draftByTask.get(task.taskId) ?? task.lines,
    })),
    adjustmentPercent: draft.adjustmentPercent ?? base.adjustmentPercent,
    adjustmentLabel: draft.adjustmentLabel ?? base.adjustmentLabel,
  };
}

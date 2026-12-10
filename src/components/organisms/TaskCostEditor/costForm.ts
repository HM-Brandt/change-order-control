import type { CostLineValues } from '@/components/molecules';

/** One line of the form: CostLineValues plus its server id. */
export interface CostFormLine extends CostLineValues {
  /**
   * `null` = new line (D7 `id: null`). Not called `id`: useFieldArray uses `id` as the key of
   * `fields` and would overwrite it. The page maps `lineId` ↔ `id` on load and save (11.1, 11.4).
   */
  lineId: number | null;
}

/** The whole detail form; matches the PUT body (D10). */
export interface CostFormValues {
  tasks: { taskId: number; lines: CostFormLine[] }[];
  /** Text as typed; blank = 0 (D9, D10). */
  adjustmentPercent: string;
  adjustmentLabel: string;
}

export const emptyCostLine = (): CostFormLine => ({
  lineId: null,
  category: '',
  description: '',
  quantity: '',
  hours: '',
  rate: '',
});

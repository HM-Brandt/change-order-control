export const COST_CATEGORIES = [
  'FOREMAN',
  'LABOR',
  'EQUIPMENT',
  'TOOL',
  'DUMPSTER',
  'MATERIAL',
  'OTHER',
] as const;

/** Closed union: the spec allows only these 7 categories. */
export type CostCategory = (typeof COST_CATEGORIES)[number];

/** A cost line as returned by `GET .../costs` and the `PUT` response (D7). */
export interface CostLine {
  id: number;
  category: CostCategory;
  description: string | null;
  quantity: number;
  hours: number | null;
  /** Money: operate only through `toBig()`. */
  rate: number;
  /** Money: operate only through `toBig()`. */
  total: number;
}

export interface TaskCosts {
  taskId: number;
  /** Money: operate only through `toBig()`. */
  subtotal: number;
  lines: CostLine[];
}

export interface ChangeOrderCosts {
  changeOrderId: number;
  /** Sum of the task subtotals, without the adjustment. Money: operate only through `toBig()`. */
  subtotal: number;
  /** 0–100 with at most 2 decimals; 0 = no adjustment (D7). */
  adjustmentPercent: number;
  /** Name of the adjustment (e.g. "Taxes"); `null` when the percent is 0. */
  adjustmentLabel: string | null;
  /** round(subtotal × adjustmentPercent / 100, 2) half-up. Money: operate only through `toBig()`. */
  adjustmentAmount: number;
  /** `subtotal + adjustmentAmount`. Money: operate only through `toBig()`. */
  amount: number;
  tasks: TaskCosts[];
}

/** `PUT .../costs` body line: `id: null` is a new line; the client never sends totals (D7). */
export interface CostLineInput {
  id: number | null;
  category: CostCategory;
  description: string | null;
  quantity: number;
  hours: number | null;
  /** Money: operate only through `toBig()`. */
  rate: number;
}

export interface TaskCostsInput {
  taskId: number;
  lines: CostLineInput[];
}

/** The `PUT` replaces every line of the order (D7). */
export interface SaveCostsRequest {
  /** 0–100 with at most 2 decimals (D7). */
  adjustmentPercent: number;
  /** `null` when `adjustmentPercent` is 0. */
  adjustmentLabel: string | null;
  tasks: TaskCostsInput[];
}

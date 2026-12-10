import Big from 'big.js';
import { formatCurrency } from '@/lib/format';

// Rounding always passes Big.roundHalfUp explicitly; the global Big.DP / Big.RM stay untouched (D9).

export type MoneyInput = Big | string | number | null | undefined;

// Plain decimal only: commas, '$', exponents and text are rejected.
const DECIMAL = /^-?(\d+(\.\d*)?|\.\d+)$/;

/** Safe conversion: never throws. '' / null / undefined / invalid / NaN / ±Infinity → null. */
export function toBig(value: MoneyInput): Big | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Big) return value;
  try {
    if (typeof value === 'string') {
      const trimmed = value.trim();
      return DECIMAL.test(trimmed) ? new Big(trimmed) : null;
    }
    if (typeof value === 'number') {
      // String(n) gives the shortest exact decimal of an API number (117.5 → '117.5').
      return Number.isFinite(value) ? new Big(String(value)) : null;
    }
    // A Big from another copy of big.js fails instanceof; rebuild it from its exact string.
    return new Big(String(value));
  } catch {
    return null;
  }
}

function isBlank(value: MoneyInput): boolean {
  return (
    value === null || value === undefined || (typeof value === 'string' && value.trim() === '')
  );
}

/** quantity × (hours ?? 1) × rate, rounded to 2 decimals half-up (D7, D9). */
export function lineTotal(line: {
  quantity: MoneyInput;
  hours?: MoneyInput;
  rate: MoneyInput;
}): Big {
  const quantity = toBig(line.quantity);
  const rate = toBig(line.rate);
  const hours = isBlank(line.hours) ? new Big(1) : toBig(line.hours);
  if (quantity === null || rate === null || hours === null) return new Big(0);
  return quantity.times(hours).times(rate).round(2, Big.roundHalfUp);
}

/** Sum of totals rounded to 2 decimals half-up; invalid values count as 0. */
export function sumTotals(values: Iterable<MoneyInput>): Big {
  let sum = new Big(0);
  for (const value of values) {
    const amount = toBig(value);
    if (amount !== null) sum = sum.plus(amount);
  }
  return sum.round(2, Big.roundHalfUp);
}

/**
 * The adjustment percentage when it is valid (D7): a number from 0 to 100 with at most 2 decimals.
 * Blank, unreadable, out of range or with more decimals → null.
 */
export function parseAdjustmentPercent(value: MoneyInput): Big | null {
  const percent = toBig(value);
  if (percent === null || percent.lt(0) || percent.gt(100)) return null;
  return percent.eq(percent.round(2, Big.roundDown)) ? percent : null;
}

/**
 * subtotal × percent / 100, rounded to 2 decimals half-up (D7, D9). A blank or invalid percent or
 * subtotal gives 0.
 */
export function adjustmentAmount(subtotal: MoneyInput, percent: MoneyInput): Big {
  const base = toBig(subtotal);
  const rate = parseAdjustmentPercent(percent);
  if (base === null || rate === null) return new Big(0);
  // times('0.01') instead of div(100): multiplication is exact and never depends on Big.DP.
  return base.times(rate).times('0.01').round(2, Big.roundHalfUp);
}

export interface OrderTotals {
  /** Sum of the task subtotals, without the adjustment. */
  subtotal: Big;
  adjustment: Big;
  /** subtotal + adjustment. */
  total: Big;
}

/** The order's subtotal, adjustment and total; the page and the `/costs` mock share this rule. */
export function orderTotals({
  subtotal,
  percent,
}: {
  subtotal: MoneyInput;
  percent: MoneyInput;
}): OrderTotals {
  const base = toBig(subtotal) ?? new Big(0);
  const adjustment = adjustmentAmount(base, percent);
  return { subtotal: base, adjustment, total: base.plus(adjustment) };
}

/** USD en-US: '$2,782.00'. Invalid values show '$0.00'. */
export function formatUSD(value: MoneyInput): string {
  return formatCurrency(toBig(value)?.toFixed(2, Big.roundHalfUp) ?? '0.00');
}

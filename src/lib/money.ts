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

/** USD en-US: '$2,782.00'. Invalid values show '$0.00'. */
export function formatUSD(value: MoneyInput): string {
  return formatCurrency(toBig(value)?.toFixed(2, Big.roundHalfUp) ?? '0.00');
}

import Big from 'big.js';
import { describe, expect, it } from 'vitest';
import {
  adjustmentAmount,
  formatUSD,
  lineTotal,
  orderTotals,
  parseAdjustmentPercent,
  sumTotals,
  toBig,
  type MoneyInput,
} from '@/lib/money';

describe('spec change-order-costing: line total and order total', () => {
  it('Línea con horas: 1 × 6 × 117.00 → $702.00', () => {
    const total = lineTotal({ quantity: '1', hours: '6', rate: '117.00' });
    expect(total.toFixed(2)).toBe('702.00');
    expect(formatUSD(total)).toBe('$702.00');
  });

  it('Línea con varias personas: 2 × 6 × 85.00 → $1,020.00', () => {
    const total = lineTotal({ quantity: '2', hours: '6', rate: '85.00' });
    expect(total.toFixed(2)).toBe('1020.00');
    expect(formatUSD(total)).toBe('$1,020.00');
  });

  it('Línea sin horas: DUMPSTER "1/2 load", 1 × (no hours) × 300.00 → $300.00', () => {
    const total = lineTotal({ quantity: '1', hours: '', rate: '300.00' });
    expect(total.toFixed(2)).toBe('300.00');
    expect(formatUSD(total)).toBe('$300.00');
  });

  it('half-up without floating-point error: 3 × 1.5 × 33.33 = 149.985 → $149.99', () => {
    const total = lineTotal({ quantity: '3', hours: '1.5', rate: '33.33' });
    expect(total.toFixed(2)).toBe('149.99');
    expect(formatUSD(total)).toBe('$149.99');
  });

  it('Orden con dos tareas: $2,022.00 + $760.00 → $2,782.00', () => {
    const total = sumTotals(['2022.00', '760.00']);
    expect(total.toFixed(2)).toBe('2782.00');
    expect(formatUSD('2022.00')).toBe('$2,022.00');
    expect(formatUSD('760.00')).toBe('$760.00');
    expect(formatUSD(total)).toBe('$2,782.00');
  });
});

describe('toBig', () => {
  it.each<[MoneyInput, string]>([
    ['117.50', '117.50'],
    [117.5, '117.50'],
    ['  12 ', '12.00'],
    ['5.', '5.00'],
    ['.5', '0.50'],
    ['-3', '-3.00'],
    [0, '0.00'],
    [2782, '2782.00'],
  ])('converts %j to %s', (input, expected) => {
    const result = toBig(input);
    expect(result).toBeInstanceOf(Big);
    expect(result?.toFixed(2)).toBe(expected);
  });

  it.each<[string, MoneyInput]>([
    ['empty string', ''],
    ['blank string', '   '],
    ['null', null],
    ['undefined', undefined],
    ['text', 'abc'],
    ['thousands separator', '1,000'],
    ['exponent', '1e3'],
    ['currency symbol', '$5'],
    ['NaN', NaN],
    ['Infinity', Infinity],
    ['-Infinity', -Infinity],
  ])('returns null for %s without throwing', (_label, input) => {
    expect(() => toBig(input)).not.toThrow();
    expect(toBig(input)).toBeNull();
  });

  it('returns the same instance for a Big', () => {
    const value = new Big('42.10');
    expect(toBig(value)).toBe(value);
  });
});

describe('lineTotal', () => {
  it('is 0 while quantity is empty', () => {
    expect(lineTotal({ quantity: '', hours: '6', rate: '117.00' }).eq(0)).toBe(true);
  });

  it('is 0 while rate is empty or invalid', () => {
    expect(lineTotal({ quantity: '1', hours: '6', rate: '' }).eq(0)).toBe(true);
    expect(lineTotal({ quantity: '1', hours: '6', rate: null }).eq(0)).toBe(true);
    expect(lineTotal({ quantity: '1', hours: '6', rate: '1,000' }).eq(0)).toBe(true);
  });

  it('is 0 when hours has non-numeric text', () => {
    expect(lineTotal({ quantity: '1', hours: 'abc', rate: '117.00' }).eq(0)).toBe(true);
  });

  it('counts blank, null or missing hours as 1', () => {
    expect(lineTotal({ quantity: '2', hours: '  ', rate: '300.00' }).toFixed(2)).toBe('600.00');
    expect(lineTotal({ quantity: '2', hours: null, rate: '300.00' }).toFixed(2)).toBe('600.00');
    expect(lineTotal({ quantity: '2', rate: '300.00' }).toFixed(2)).toBe('600.00');
  });

  it('rounds half-up to cents: 0.005 × 1 × 1 → 0.01', () => {
    expect(lineTotal({ quantity: '0.005', hours: '1', rate: '1' }).toFixed(2)).toBe('0.01');
    expect(lineTotal({ quantity: 0.005, hours: 1, rate: 1 }).eq('0.01')).toBe(true);
  });

  it('accepts number values as the API sends them', () => {
    expect(lineTotal({ quantity: 1, hours: 6, rate: 117 }).toFixed(2)).toBe('702.00');
    expect(lineTotal({ quantity: 2, hours: 6, rate: 85 }).toFixed(2)).toBe('1020.00');
    expect(lineTotal({ quantity: 1, hours: null, rate: 300 }).toFixed(2)).toBe('300.00');
    expect(lineTotal({ quantity: 3, hours: 1.5, rate: 33.33 }).toFixed(2)).toBe('149.99');
  });

  it('rounds only the final result, not the intermediate product', () => {
    // 0.333 × 3 = 0.999 exactly; rounding each factor first would give 0.33 × 3 = 0.99.
    expect(lineTotal({ quantity: '0.333', hours: '3', rate: '1' }).toFixed(2)).toBe('1.00');
  });
});

describe('sumTotals', () => {
  it('is 0 for an empty list', () => {
    expect(sumTotals([]).eq(0)).toBe(true);
    expect(sumTotals([]).toFixed(2)).toBe('0.00');
  });

  it('counts invalid values as 0', () => {
    expect(sumTotals(['10.25', 'abc', null, '', undefined, NaN, '1,000', 5.5]).toFixed(2)).toBe(
      '15.75',
    );
  });

  it('accepts any iterable, such as a generator', () => {
    function* totals(): Generator<MoneyInput> {
      yield '2022.00';
      yield new Big('760.00');
    }
    expect(sumTotals(totals()).toFixed(2)).toBe('2782.00');
  });

  it('adds without floating-point error', () => {
    expect(sumTotals([0.1, 0.2]).eq('0.3')).toBe(true);
  });
});

describe('formatUSD', () => {
  it('shows $0.00 for null, undefined and invalid values', () => {
    expect(formatUSD(null)).toBe('$0.00');
    expect(formatUSD(undefined)).toBe('$0.00');
    expect(formatUSD('abc')).toBe('$0.00');
    expect(formatUSD(NaN)).toBe('$0.00');
  });

  it('formats en-US with thousands separators and 2 decimals, rounding half-up', () => {
    expect(formatUSD(new Big('1234567.891'))).toBe('$1,234,567.89');
    expect(formatUSD(2782)).toBe('$2,782.00');
    expect(formatUSD('0.005')).toBe('$0.01');
  });
});

describe('parseAdjustmentPercent (17.1)', () => {
  it.each<[MoneyInput, string]>([
    ['0', '0'],
    ['100', '100'],
    ['8.25', '8.25'],
    ['5', '5'],
    [' 5 ', '5'],
    [5, '5'],
    [8.25, '8.25'],
  ])('%j is a valid percentage: %s', (input, expected) => {
    const result = parseAdjustmentPercent(input);
    expect(result).toBeInstanceOf(Big);
    expect(result?.toString()).toBe(expected);
  });

  it.each<[string, MoneyInput]>([
    ['blank', ''],
    ['blank with spaces', '   '],
    ['null', null],
    ['undefined', undefined],
    ['text', 'abc'],
    ['negative', '-1'],
    ['above 100', '100.01'],
    ['101', '101'],
    ['3 decimals', '5.125'],
    ['NaN', NaN],
  ])('%s → null', (_label, input) => {
    expect(() => parseAdjustmentPercent(input)).not.toThrow();
    expect(parseAdjustmentPercent(input)).toBeNull();
  });
});

describe('adjustmentAmount (17.1, spec "Ajuste porcentual de la orden")', () => {
  it('Con ajuste: $2,782.00 × 5 % → $139.10', () => {
    const amount = adjustmentAmount('2782.00', '5');
    expect(amount.toFixed(2)).toBe('139.10');
    expect(formatUSD(amount)).toBe('$139.10');
  });

  it('Redondeo del ajuste: $149.99 × 8.25 % = 12.374175 → $12.37', () => {
    const amount = adjustmentAmount('149.99', '8.25');
    expect(amount.toFixed(2)).toBe('12.37');
    expect(formatUSD(amount)).toBe('$12.37');
  });

  it('half-up: $10.10 × 5 % = 0.505 → $0.51', () => {
    expect(adjustmentAmount('10.10', '5').toFixed(2)).toBe('0.51');
  });

  it('accepts numbers and Big as well as strings', () => {
    expect(adjustmentAmount(2782, 5).toFixed(2)).toBe('139.10');
    expect(adjustmentAmount(new Big('2782'), new Big('5')).toFixed(2)).toBe('139.10');
  });

  it('100 % doubles nothing: the adjustment equals the subtotal', () => {
    expect(adjustmentAmount('2782.00', '100').toFixed(2)).toBe('2782.00');
  });

  it.each<[string, MoneyInput]>([
    ['blank', ''],
    ['null', null],
    ['undefined', undefined],
    ['0', '0'],
    ['text', 'abc'],
    ['negative', '-1'],
    ['above 100', '100.01'],
    ['101', '101'],
    ['3 decimals', '5.125'],
  ])('a %s percentage gives 0', (_label, percent) => {
    const amount = adjustmentAmount('2782.00', percent);
    expect(amount).toBeInstanceOf(Big);
    expect(amount.eq(0)).toBe(true);
  });

  it('an invalid subtotal gives 0', () => {
    expect(adjustmentAmount('abc', '5').eq(0)).toBe(true);
    expect(adjustmentAmount(null, '5').eq(0)).toBe(true);
  });

  it('does not change Big.DP or Big.RM (D9)', () => {
    const { DP, RM } = Big;
    adjustmentAmount('149.99', '8.25');
    orderTotals({ subtotal: '149.99', percent: '8.25' });
    expect(Big.DP).toBe(DP);
    expect(Big.RM).toBe(RM);
  });
});

describe('orderTotals (17.1, spec "Subtotales y total de la orden")', () => {
  it('Con ajuste: subtotal $2,782.00, 5 % → adjustment $139.10, total $2,921.10', () => {
    const totals = orderTotals({ subtotal: '2782.00', percent: '5' });
    expect(formatUSD(totals.subtotal)).toBe('$2,782.00');
    expect(formatUSD(totals.adjustment)).toBe('$139.10');
    expect(formatUSD(totals.total)).toBe('$2,921.10');
  });

  it('Sin ajuste: a blank percentage gives adjustment 0 and total = subtotal', () => {
    const totals = orderTotals({ subtotal: '2782.00', percent: '' });
    expect(totals.adjustment.eq(0)).toBe(true);
    expect(totals.total.toFixed(2)).toBe('2782.00');
  });

  it.each(['101', '-1', '5.125', 'abc'])(
    'an invalid percentage (%s) gives adjustment 0 and total = subtotal',
    (percent) => {
      const totals = orderTotals({ subtotal: '1722.00', percent });
      expect(totals.adjustment.eq(0)).toBe(true);
      expect(totals.total.toFixed(2)).toBe('1722.00');
    },
  );

  it('task 19 with 1×6×117 and 2×6×85 ($1,722.00) and 5 % → $86.10, total $1,808.10', () => {
    const subtotal = sumTotals([
      lineTotal({ quantity: '1', hours: '6', rate: '117' }),
      lineTotal({ quantity: '2', hours: '6', rate: '85' }),
    ]);
    const totals = orderTotals({ subtotal, percent: '5' });
    expect(formatUSD(totals.subtotal)).toBe('$1,722.00');
    expect(formatUSD(totals.adjustment)).toBe('$86.10');
    expect(formatUSD(totals.total)).toBe('$1,808.10');
  });

  it('an invalid subtotal counts as 0', () => {
    const totals = orderTotals({ subtotal: 'abc', percent: '5' });
    expect(totals.subtotal.eq(0)).toBe(true);
    expect(totals.total.eq(0)).toBe(true);
  });
});

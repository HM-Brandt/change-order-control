import { describe, expect, it } from 'vitest';
import type { CostFormLine } from '@/components/organisms';
import { COST_CATEGORIES } from '@/types';
import { costFormSchema, costFormStructureSchema, costLineSchema } from './costSchema';

// Unit tests of the costs form schema (11.1, spec change-order-costing "Validación de líneas"):
// it validates the form's strings and returns them untouched.

/** A valid line: FOREMAN 1 × 6 × 117.00 (the spec's $702.00 line). */
const validLine: CostFormLine = {
  lineId: null,
  category: 'FOREMAN',
  description: '',
  quantity: '1',
  hours: '6',
  rate: '117.00',
};

const line = (changes: Partial<CostFormLine>): CostFormLine => ({ ...validLine, ...changes });

/** The `[path, message]` of every issue of one line. */
function issuesOf(value: CostFormLine): [string, string][] {
  const result = costLineSchema.safeParse(value);
  if (result.success) return [];
  return result.error.issues.map((issue) => [issue.path.join('.'), issue.message]);
}

describe('costLineSchema (11.1)', () => {
  it('a valid line passes and comes out exactly as it went in (strings, no transform)', () => {
    const result = costLineSchema.safeParse(validLine);
    expect(result.success).toBe(true);
    expect(result.data).toEqual(validLine);
  });

  it.each(COST_CATEGORIES)('accepts the category %s', (category) => {
    // OTHER needs a description, so every category gets one here.
    expect(issuesOf(line({ category, description: 'Crew' }))).toEqual([]);
  });

  it('spec "Selección de categoría": a category outside the seven is rejected', () => {
    const result = costLineSchema.safeParse({ ...validLine, category: 'PLUMBING' });
    expect(result.success).toBe(false);
  });

  it('a missing category says "Select a category"', () => {
    expect(issuesOf(line({ category: '' }))).toEqual([['category', 'Select a category']]);
  });

  describe('quantity', () => {
    it('spec "Cantidad inválida": quantity 0 says "Quantity must be greater than 0"', () => {
      expect(issuesOf(line({ quantity: '0' }))).toEqual([
        ['quantity', 'Quantity must be greater than 0'],
      ]);
    });

    it('a negative quantity says "Quantity must be greater than 0"', () => {
      expect(issuesOf(line({ quantity: '-1' }))).toEqual([
        ['quantity', 'Quantity must be greater than 0'],
      ]);
    });

    it.each(['', '   '])('a blank quantity (%j) says "Quantity is required"', (quantity) => {
      expect(issuesOf(line({ quantity }))).toEqual([['quantity', 'Quantity is required']]);
    });

    it.each(['abc', '1,000', '$5', '1e3'])('"%s" says "Enter a number"', (quantity) => {
      expect(issuesOf(line({ quantity }))).toEqual([['quantity', 'Enter a number']]);
    });

    it('a decimal quantity such as 0.5 is valid', () => {
      expect(issuesOf(line({ quantity: '0.5' }))).toEqual([]);
    });
  });

  describe('hours', () => {
    it('hours 0 says "Hours must be greater than 0"', () => {
      expect(issuesOf(line({ hours: '0' }))).toEqual([['hours', 'Hours must be greater than 0']]);
    });

    it('negative hours say "Hours must be greater than 0"', () => {
      expect(issuesOf(line({ hours: '-2' }))).toEqual([['hours', 'Hours must be greater than 0']]);
    });

    it('spec "Línea sin horas": blank hours are valid (a line without hours)', () => {
      expect(
        issuesOf(
          line({ category: 'DUMPSTER', description: '1/2 load', hours: '', rate: '300.00' }),
        ),
      ).toEqual([]);
    });

    it('non-numeric hours say "Enter a number"', () => {
      expect(issuesOf(line({ hours: 'six' }))).toEqual([['hours', 'Enter a number']]);
    });

    it('spec "Precisión decimal": hours 1.5 are valid', () => {
      expect(issuesOf(line({ quantity: '3', hours: '1.5', rate: '33.33' }))).toEqual([]);
    });
  });

  describe('rate', () => {
    it('a rate with 3 decimals ("1.234") says "Rate can have at most 2 decimals"', () => {
      expect(issuesOf(line({ rate: '1.234' }))).toEqual([
        ['rate', 'Rate can have at most 2 decimals'],
      ]);
    });

    it.each(['0', '0.00', '117', '117.5', '117.50'])('rate "%s" is valid', (rate) => {
      expect(issuesOf(line({ rate }))).toEqual([]);
    });

    it('a negative rate says "Rate must be 0 or greater"', () => {
      expect(issuesOf(line({ rate: '-1' }))).toEqual([['rate', 'Rate must be 0 or greater']]);
    });

    it('a blank rate says "Rate is required"', () => {
      expect(issuesOf(line({ rate: '' }))).toEqual([['rate', 'Rate is required']]);
    });

    it('a non-numeric rate says "Enter a number"', () => {
      expect(issuesOf(line({ rate: '$117' }))).toEqual([['rate', 'Enter a number']]);
    });
  });

  describe('description', () => {
    it.each(['', '   '])(
      'spec "OTHER sin descripción": OTHER with description %j says "Description is required for Other"',
      (description) => {
        expect(issuesOf(line({ category: 'OTHER', description }))).toEqual([
          ['description', 'Description is required for Other'],
        ]);
      },
    );

    it('OTHER with a description is valid', () => {
      expect(issuesOf(line({ category: 'OTHER', description: 'Permit fee' }))).toEqual([]);
    });

    it('the other categories do not need a description', () => {
      expect(issuesOf(line({ category: 'LABOR', description: '' }))).toEqual([]);
    });
  });

  it('marks every invalid field of the same line at once', () => {
    expect(
      issuesOf({
        lineId: null,
        category: '',
        description: '',
        quantity: '0',
        hours: '0',
        rate: '1.234',
      }),
    ).toEqual([
      ['category', 'Select a category'],
      ['quantity', 'Quantity must be greater than 0'],
      ['hours', 'Hours must be greater than 0'],
      ['rate', 'Rate can have at most 2 decimals'],
    ]);
  });
});

describe('costFormSchema (11.1)', () => {
  it('accepts the form of Change Order 20 with an empty task (task 21 with lines: [])', () => {
    const values = {
      tasks: [
        { taskId: 19, lines: [validLine, line({ lineId: 6, category: 'LABOR', quantity: '2' })] },
        { taskId: 21, lines: [] },
      ],
    };
    const result = costFormSchema.safeParse(values);
    expect(result.success).toBe(true);
    expect(result.data).toEqual(values);
  });

  it('reports each issue at tasks.N.lines.M.<field>', () => {
    const result = costFormSchema.safeParse({
      tasks: [
        { taskId: 19, lines: [validLine, line({ quantity: '0' })] },
        { taskId: 21, lines: [line({ category: 'OTHER', description: '' })] },
      ],
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => [issue.path.join('.'), issue.message])).toEqual([
      ['tasks.0.lines.1.quantity', 'Quantity must be greater than 0'],
      ['tasks.1.lines.0.description', 'Description is required for Other'],
    ]);
  });
});

describe('costFormStructureSchema (11.6)', () => {
  it('accepts the shape even with values the line rules reject (a draft keeps them)', () => {
    const values = { tasks: [{ taskId: 19, lines: [line({ quantity: '0', category: '' })] }] };
    expect(costFormStructureSchema.safeParse(values).success).toBe(true);
  });

  it.each([
    ['no tasks key', {}],
    ['a number quantity', { tasks: [{ taskId: 19, lines: [{ ...validLine, quantity: 1 }] }] }],
    ['a task without taskId', { tasks: [{ lines: [] }] }],
    ['an unknown category', { tasks: [{ taskId: 19, lines: [{ ...validLine, category: 'X' }] }] }],
  ])('rejects a wrong shape: %s', (_name, value) => {
    expect(costFormStructureSchema.safeParse(value).success).toBe(false);
  });
});

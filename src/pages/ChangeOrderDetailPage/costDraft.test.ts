import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CostFormValues } from '@/components/organisms';
import { clearCostDraft, costDraftKey, loadCostDraft, saveCostDraft } from './costDraft';

// Unit tests of the local cost drafts of D11 (11.6): `coc:cost-draft:<id>` in localStorage.

const values: CostFormValues = {
  tasks: [
    {
      taskId: 19,
      lines: [
        {
          lineId: null,
          category: 'FOREMAN',
          description: '',
          quantity: '1',
          hours: '6',
          rate: '117',
        },
      ],
    },
    { taskId: 21, lines: [] },
  ],
  adjustmentPercent: '5',
  adjustmentLabel: 'Taxes',
};

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('costDraft (11.6)', () => {
  it('the key of Change Order 20 is coc:cost-draft:20', () => {
    expect(costDraftKey(20)).toBe('coc:cost-draft:20');
  });

  it('saveCostDraft stores { savedAt (ISO), values } under the key', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-30T16:12:00Z'));

    saveCostDraft(20, values);

    expect(JSON.parse(localStorage.getItem('coc:cost-draft:20') ?? 'null')).toEqual({
      savedAt: '2026-11-30T16:12:00.000Z',
      values,
    });
  });

  it('loadCostDraft reads back what saveCostDraft stored', () => {
    saveCostDraft(20, values);

    const draft = loadCostDraft(20);
    expect(draft?.values).toEqual(values);
    expect(Number.isNaN(Date.parse(draft?.savedAt ?? ''))).toBe(false);
  });

  it('each change order has its own draft', () => {
    saveCostDraft(20, values);

    expect(loadCostDraft(6)).toBeNull();
    expect(localStorage.getItem('coc:cost-draft:20')).not.toBeNull();
  });

  it('loadCostDraft returns null when there is no draft', () => {
    expect(loadCostDraft(20)).toBeNull();
  });

  it('a draft with corrupt JSON is ignored and removed', () => {
    localStorage.setItem('coc:cost-draft:20', '{not json');

    expect(loadCostDraft(20)).toBeNull();
    expect(localStorage.getItem('coc:cost-draft:20')).toBeNull();
  });

  it.each([
    ['no savedAt', { values }],
    ['no values', { savedAt: '2026-11-30T16:12:00Z' }],
    ['values of another shape', { savedAt: '2026-11-30T16:12:00Z', values: { lines: [] } }],
    [
      'a line with a number quantity',
      {
        savedAt: '2026-11-30T16:12:00Z',
        values: { tasks: [{ taskId: 19, lines: [{ ...values.tasks[0].lines[0], quantity: 1 }] }] },
      },
    ],
    ['null', null],
  ])('a draft with the wrong shape (%s) is ignored and removed', (_name, stored) => {
    localStorage.setItem('coc:cost-draft:20', JSON.stringify(stored));

    expect(loadCostDraft(20)).toBeNull();
    expect(localStorage.getItem('coc:cost-draft:20')).toBeNull();
  });

  it('a draft with invalid values but the right shape is kept (the user fixes them after restoring)', () => {
    const invalid: CostFormValues = {
      tasks: [
        { taskId: 19, lines: [{ ...values.tasks[0].lines[0], quantity: '0', category: '' }] },
      ],
      adjustmentPercent: '101',
      adjustmentLabel: '',
    };
    saveCostDraft(20, invalid);

    expect(loadCostDraft(20)?.values).toEqual(invalid);
  });

  it('17.1: a draft saved before the adjustment existed (only tasks) is still loaded', () => {
    const oldValues = { tasks: values.tasks };
    localStorage.setItem(
      'coc:cost-draft:20',
      JSON.stringify({ savedAt: '2026-11-30T16:12:00Z', values: oldValues }),
    );

    const draft = loadCostDraft(20);
    expect(draft?.values).toEqual(oldValues);
    expect(draft?.values.adjustmentPercent).toBeUndefined();
    expect(localStorage.getItem('coc:cost-draft:20')).not.toBeNull();
  });

  it('17.1: a draft whose adjustment is not text is ignored and removed', () => {
    localStorage.setItem(
      'coc:cost-draft:20',
      JSON.stringify({
        savedAt: '2026-11-30T16:12:00Z',
        values: { tasks: values.tasks, adjustmentPercent: 5, adjustmentLabel: 'Taxes' },
      }),
    );

    expect(loadCostDraft(20)).toBeNull();
    expect(localStorage.getItem('coc:cost-draft:20')).toBeNull();
  });

  it('clearCostDraft removes only that draft', () => {
    saveCostDraft(20, values);
    saveCostDraft(6, values);

    clearCostDraft(20);

    expect(localStorage.getItem('coc:cost-draft:20')).toBeNull();
    expect(localStorage.getItem('coc:cost-draft:6')).not.toBeNull();
  });

  it('never throws when localStorage fails', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Denied', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('Denied', 'SecurityError');
    });

    expect(() => saveCostDraft(20, values)).not.toThrow();
    expect(loadCostDraft(20)).toBeNull();
    expect(() => clearCostDraft(20)).not.toThrow();
  });
});

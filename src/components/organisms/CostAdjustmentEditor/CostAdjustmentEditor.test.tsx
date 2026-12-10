import type { ReactNode } from 'react';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FormProvider, useForm, type UseFormReturn } from 'react-hook-form';
import { afterEach, describe, expect, it } from 'vitest';
import { CostAdjustmentEditor, type CostFormValues } from '@/components/organisms';
import type { MoneyInput } from '@/lib/money';
import { mockMatchMedia } from '@/test/mockMatchMedia';
import { renderWithTheme } from '@/test/renderWithTheme';

// 17.3: the "Order summary" organism. The amounts come by props (the page calculates them); the
// name and percentage are fields of the costs form, so it is rendered inside a test FormProvider.

interface FormHarnessProps {
  adjustmentPercent: string;
  adjustmentLabel: string;
  children: ReactNode;
  onReady?: (methods: UseFormReturn<CostFormValues>) => void;
}

/** The test FormProvider: the detail form with one task without lines and the adjustment. */
function FormHarness({ adjustmentPercent, adjustmentLabel, children, onReady }: FormHarnessProps) {
  const methods = useForm<CostFormValues>({
    defaultValues: { tasks: [{ taskId: 19, lines: [] }], adjustmentPercent, adjustmentLabel },
  });
  onReady?.(methods);
  return <FormProvider {...methods}>{children}</FormProvider>;
}

interface RenderOptions {
  percent?: string;
  label?: string;
  /** Task 19 with 1×6×117 and 2×6×85, and 5 %: the page would pass these amounts. */
  subtotal?: MoneyInput;
  adjustment?: MoneyInput;
  total?: MoneyInput;
  readOnly?: boolean;
}

function renderEditor({
  percent = '5',
  label = 'Taxes',
  subtotal = '1722.00',
  adjustment = '86.10',
  total = '1808.10',
  readOnly,
}: RenderOptions = {}) {
  let methods: UseFormReturn<CostFormValues> | undefined;
  renderWithTheme(
    <FormHarness
      adjustmentPercent={percent}
      adjustmentLabel={label}
      onReady={(value) => {
        methods = value;
      }}
    >
      <CostAdjustmentEditor
        subtotal={subtotal}
        adjustment={adjustment}
        total={total}
        readOnly={readOnly}
      />
    </FormHarness>,
  );
  return { methods: () => methods! };
}

const summary = () => screen.getByRole('region', { name: 'Order summary' });

/** The amount next to a label of the breakdown (TotalRow). */
function amountNextTo(label: string): string {
  const element = within(summary()).getByText(label, { exact: true });
  return element.parentElement?.textContent?.replace(label, '') ?? '';
}

/** The labels of the breakdown rows, in order. */
function rowLabels(): string[] {
  const all = ['Subtotal', 'Order total'];
  return within(summary())
    .getAllByText((content, element) => {
      if (element?.tagName !== 'SPAN' || !element.parentElement) return false;
      // A TotalRow label: a span whose next sibling holds the amount.
      return all.includes(content) || /\(\d+(\.\d+)?%\)$/.test(content);
    })
    .map((element) => element.textContent ?? '');
}

let restoreMatchMedia: (() => void) | undefined;
afterEach(() => {
  restoreMatchMedia?.();
  restoreMatchMedia = undefined;
});

describe('CostAdjustmentEditor (17.3)', () => {
  it('is a section "Order summary" with an h3 title', () => {
    renderEditor();

    const region = summary();
    expect(region.tagName).toBe('SECTION');
    expect(
      within(region).getByRole('heading', { level: 3, name: 'Order summary' }),
    ).toBeInTheDocument();
  });

  it('has "Adjustment name" (placeholder "e.g. Taxes") and "Percentage" (placeholder "0", "%", decimal keyboard)', () => {
    renderEditor({ percent: '', label: '' });

    const name = within(summary()).getByRole('textbox', { name: 'Adjustment name' });
    expect(name).toHaveAttribute('placeholder', 'e.g. Taxes');
    expect(name).toHaveValue('');
    const percent = within(summary()).getByRole('textbox', { name: 'Percentage' });
    expect(percent).toHaveAttribute('placeholder', '0');
    expect(percent).toHaveAttribute('inputmode', 'decimal');
    expect(percent).toHaveValue('');
    expect(within(summary()).getByText('%')).toBeInTheDocument();
  });

  it('spec "Con ajuste": "Taxes" and 5 show Subtotal $1,722.00, "Taxes (5%)" $86.10 and Order total $1,808.10, in that order', () => {
    renderEditor();

    expect(within(summary()).getByRole('textbox', { name: 'Adjustment name' })).toHaveValue(
      'Taxes',
    );
    expect(within(summary()).getByRole('textbox', { name: 'Percentage' })).toHaveValue('5');
    expect(amountNextTo('Subtotal')).toBe('$1,722.00');
    expect(amountNextTo('Taxes (5%)')).toBe('$86.10');
    expect(amountNextTo('Order total')).toBe('$1,808.10');
    expect(rowLabels()).toEqual(['Subtotal', 'Taxes (5%)', 'Order total']);
  });

  it('spec "Sin ajuste": a blank percentage shows no adjustment row, only Subtotal and Order total', () => {
    renderEditor({ percent: '', label: '', adjustment: 0, total: '1722.00' });

    expect(rowLabels()).toEqual(['Subtotal', 'Order total']);
    expect(amountNextTo('Subtotal')).toBe('$1,722.00');
    expect(amountNextTo('Order total')).toBe('$1,722.00');
    expect(within(summary()).queryByText(/%\)$/)).toBeNull();
  });

  it.each(['0', '0.00'])('a percentage of %j shows no adjustment row', (percent) => {
    renderEditor({ percent, label: 'Taxes', adjustment: 0, total: '1722.00' });

    expect(rowLabels()).toEqual(['Subtotal', 'Order total']);
  });

  it.each(['101', '-1', '100.01', '5.125', 'abc'])(
    'an invalid percentage (%j) shows no adjustment row',
    (percent) => {
      renderEditor({ percent, label: 'Taxes', adjustment: 0, total: '1722.00' });

      expect(rowLabels()).toEqual(['Subtotal', 'Order total']);
      expect(within(summary()).queryByText(/^Taxes/)).toBeNull();
    },
  );

  it('without a name the row says "Adjustment (5%)"', () => {
    renderEditor({ label: '   ' });

    expect(amountNextTo('Adjustment (5%)')).toBe('$86.10');
  });

  it('a decimal percentage shows as typed: "Sales tax (8.25%)"', () => {
    renderEditor({ percent: '8.25', label: '  Sales tax ' });

    expect(within(summary()).getByText('Sales tax (8.25%)')).toBeInTheDocument();
  });

  it('typing the name and the percentage updates the form and the row label', async () => {
    const user = userEvent.setup();
    const { methods } = renderEditor({ percent: '', label: '' });

    await user.type(within(summary()).getByRole('textbox', { name: 'Adjustment name' }), 'Taxes');
    await user.type(within(summary()).getByRole('textbox', { name: 'Percentage' }), '5');

    expect(methods().getValues('adjustmentLabel')).toBe('Taxes');
    expect(methods().getValues('adjustmentPercent')).toBe('5');
    expect(within(summary()).getByText('Taxes (5%)')).toBeInTheDocument();
  });

  it('shows the errors of the form on each field, and setFocus reaches the inputs (ref wired)', async () => {
    const { methods } = renderEditor({ percent: '101', label: '' });

    act(() => {
      methods().setError('adjustmentPercent', {
        type: 'custom',
        message: 'Percentage must be between 0 and 100',
      });
      methods().setError('adjustmentLabel', {
        type: 'custom',
        message: 'Name is required when a percentage is set',
      });
    });

    const percent = within(summary()).getByRole('textbox', { name: 'Percentage' });
    const name = within(summary()).getByRole('textbox', { name: 'Adjustment name' });
    expect(percent).toHaveAttribute('aria-invalid', 'true');
    expect(percent).toHaveAccessibleDescription('Percentage must be between 0 and 100');
    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(name).toHaveAccessibleDescription('Name is required when a percentage is set');

    // RHF focuses in a setTimeout.
    act(() => methods().setFocus('adjustmentLabel'));
    await waitFor(() => expect(name).toHaveFocus());
    act(() => methods().setFocus('adjustmentPercent'));
    await waitFor(() => expect(percent).toHaveFocus());
  });

  it('spec "Reporte en borrador": readOnly has no inputs, only the breakdown with the saved name', () => {
    renderEditor({ readOnly: true });

    const region = summary();
    expect(within(region).queryAllByRole('textbox')).toEqual([]);
    expect(region.querySelectorAll('input, textarea, select')).toHaveLength(0);
    expect(rowLabels()).toEqual(['Subtotal', 'Taxes (5%)', 'Order total']);
    expect(amountNextTo('Subtotal')).toBe('$1,722.00');
    expect(amountNextTo('Taxes (5%)')).toBe('$86.10');
    expect(amountNextTo('Order total')).toBe('$1,808.10');
  });

  it('readOnly with 0 % shows only Subtotal and Order total', () => {
    renderEditor({ readOnly: true, percent: '', label: '', adjustment: 0, total: '1722.00' });

    expect(within(summary()).queryAllByRole('textbox')).toEqual([]);
    expect(rowLabels()).toEqual(['Subtotal', 'Order total']);
  });

  it.each([375, 1280])('at %i px shows the fields before the breakdown', (width) => {
    restoreMatchMedia = mockMatchMedia(width);
    renderEditor();

    const name = within(summary()).getByRole('textbox', { name: 'Adjustment name' });
    const percent = within(summary()).getByRole('textbox', { name: 'Percentage' });
    const subtotal = within(summary()).getByText('Subtotal');
    expect(name.compareDocumentPosition(percent) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(
      percent.compareDocumentPosition(subtotal) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(amountNextTo('Order total')).toBe('$1,808.10');
  });
});

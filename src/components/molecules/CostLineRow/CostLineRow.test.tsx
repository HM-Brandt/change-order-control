import { createRef, useState } from 'react';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  costLineColumns,
  CostLineRow,
  type CostLineField,
  type CostLineRowProps,
  type CostLineValues,
} from '@/components/molecules';
import { renderWithTheme } from '@/test/renderWithTheme';

const emptyLine: CostLineValues = {
  category: '',
  description: '',
  quantity: '',
  hours: '',
  rate: '',
};

// Spec change-order-costing, "Línea con horas": FOREMAN, quantity 1, hours 6, rate 117.00.
const foremanLine: CostLineValues = {
  category: 'FOREMAN',
  description: 'Foreman on night shift',
  quantity: '1',
  hours: '6',
  rate: '117',
};

// Spec change-order-costing, "Línea sin horas": DUMPSTER "1/2 load", quantity 1, no hours, rate 300.00.
const dumpsterLine: CostLineValues = {
  category: 'DUMPSTER',
  description: '1/2 load',
  quantity: '1',
  hours: '',
  rate: '300.00',
};

const FIELD_LABELS = ['Category', 'Description', 'Quantity', 'Hours', 'Rate'] as const;

const CATEGORY_LABELS = ['Foreman', 'Labor', 'Equipment', 'Tool', 'Dumpster', 'Material', 'Other'];

type OnFieldChange = NonNullable<CostLineRowProps['onFieldChange']>;

type HarnessProps = Omit<CostLineRowProps, 'value' | 'onFieldChange'> & {
  initialValue?: CostLineValues;
  onFieldChange?: (field: CostLineField, value: string) => void;
};

/** The molecule is controlled: the harness keeps the line, like useController does in 7.4. */
function Harness({ initialValue = emptyLine, onFieldChange, ...props }: HarnessProps) {
  const [value, setValue] = useState<CostLineValues>(initialValue);
  const handleChange: OnFieldChange = (field, fieldValue) => {
    onFieldChange?.(field, fieldValue);
    setValue((current) => ({ ...current, [field]: fieldValue }));
  };
  return <CostLineRow {...props} value={value} onFieldChange={handleChange} />;
}

function renderLine(props: Partial<CostLineRowProps> = {}) {
  return renderWithTheme(<CostLineRow value={foremanLine} lineLabel="Line 1" {...props} />);
}

describe.each(['row', 'card'] as const)('CostLineRow (6.3), variant %s', (variant) => {
  it(`is a group named by lineLabel with data-variant="${variant}"`, () => {
    renderLine({ variant });

    expect(screen.getByRole('group', { name: 'Line 1' })).toHaveAttribute('data-variant', variant);
  });

  it('1×6×117 shows the line total $702.00 (costing: line with hours)', () => {
    renderLine({ variant });

    expect(screen.getByText('$702.00')).toBeInTheDocument();
  });

  it('without hours the total is quantity × rate: 1×300 → $300.00 (costing: line without hours)', () => {
    renderLine({ variant, value: dumpsterLine });

    expect(screen.getByText('$300.00')).toBeInTheDocument();
  });

  it.each([
    ['2', '6', '85', '$1,020.00'],
    ['3', '1.5', '33.33', '$149.99'],
  ])('%s×%s×%s shows %s (costing: decimal precision)', (quantity, hours, rate, total) => {
    renderLine({ variant, value: { ...foremanLine, quantity, hours, rate } });

    expect(screen.getByText(total)).toBeInTheDocument();
  });

  it('the total updates while typing and is not an input', async () => {
    const user = userEvent.setup();
    renderWithTheme(<Harness lineLabel="Line 1" variant={variant} />);

    expect(screen.getByText('$0.00')).toBeInTheDocument();

    await user.type(screen.getByRole('textbox', { name: 'Quantity' }), '1');
    await user.type(screen.getByRole('textbox', { name: 'Rate' }), '117');
    expect(screen.getByText('$117.00')).toBeInTheDocument();

    await user.type(screen.getByRole('textbox', { name: 'Hours' }), '6');
    expect(screen.getByText('$702.00')).toBeInTheDocument();

    expect(screen.queryByRole('textbox', { name: /total/i })).toBeNull();
    expect(screen.queryByDisplayValue('702')).toBeNull();
    expect(screen.queryByDisplayValue('702.00')).toBeNull();
  });

  it('onFieldChange("quantity", "2") receives the text as typed', async () => {
    const user = userEvent.setup();
    const onFieldChange = vi.fn<OnFieldChange>();
    renderLine({ variant, value: emptyLine, onFieldChange });

    await user.type(screen.getByRole('textbox', { name: 'Quantity' }), '2');

    expect(onFieldChange).toHaveBeenCalledTimes(1);
    expect(onFieldChange).toHaveBeenCalledWith('quantity', '2');
  });

  it('reports each field by name, with strings and no conversion ("117.50", "1.50")', async () => {
    const user = userEvent.setup();
    const onFieldChange = vi.fn<(field: CostLineField, value: string) => void>();
    renderWithTheme(<Harness lineLabel="Line 1" variant={variant} onFieldChange={onFieldChange} />);

    await user.selectOptions(screen.getByRole('combobox', { name: 'Category' }), 'Labor');
    expect(onFieldChange).toHaveBeenLastCalledWith('category', 'LABOR');

    await user.type(screen.getByRole('textbox', { name: 'Description' }), 'Night crew');
    expect(onFieldChange).toHaveBeenLastCalledWith('description', 'Night crew');

    await user.type(screen.getByRole('textbox', { name: 'Hours' }), '1.50');
    expect(onFieldChange).toHaveBeenLastCalledWith('hours', '1.50');

    await user.type(screen.getByRole('textbox', { name: 'Rate' }), '117.50');
    expect(onFieldChange).toHaveBeenLastCalledWith('rate', '117.50');

    for (const [, value] of onFieldChange.mock.calls) {
      expect(typeof value).toBe('string');
    }
  });

  it('onFieldBlur receives the field that lost the focus', async () => {
    const user = userEvent.setup();
    const onFieldBlur = vi.fn<(field: CostLineField) => void>();
    renderLine({ variant, onFieldBlur });

    await user.click(screen.getByRole('textbox', { name: 'Quantity' }));
    await user.tab();

    expect(onFieldBlur).toHaveBeenCalledWith('quantity');
  });

  it('fieldRefs receive the input elements (focus on the first invalid field)', () => {
    const quantityRef = createRef<HTMLInputElement>();
    const rateRef = createRef<HTMLInputElement>();
    renderLine({ variant, fieldRefs: { quantity: quantityRef, rate: rateRef } });

    expect(quantityRef.current).toBe(screen.getByRole('textbox', { name: 'Quantity' }));
    expect(rateRef.current).toBe(screen.getByRole('textbox', { name: 'Rate' }));
  });

  it('the category select offers only the 7 categories, plus the placeholder while empty', () => {
    renderLine({ variant, value: emptyLine });

    const select = screen.getByRole('combobox', { name: 'Category' });
    expect(select).toHaveValue('');
    const options = within(select).getAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual([
      'Select a category',
      ...CATEGORY_LABELS,
    ]);
    expect(options[0]).toBeDisabled();
  });

  it('quantity, hours and rate use the decimal keyboard; rate has the "$" adornment', () => {
    renderLine({ variant });

    for (const name of ['Quantity', 'Hours', 'Rate']) {
      expect(screen.getByRole('textbox', { name })).toHaveAttribute('inputmode', 'decimal');
    }
    const rate = screen.getByRole('textbox', { name: 'Rate' });
    expect(rate.parentElement).toHaveTextContent('$');
    expect(screen.getByRole('textbox', { name: 'Hours' })).toHaveAttribute('placeholder', '—');
    expect(screen.getByRole('textbox', { name: 'Description' })).toHaveAttribute(
      'placeholder',
      'Optional',
    );
  });

  it('the "Remove line" button calls onRemove', async () => {
    const user = userEvent.setup();
    const onRemove = vi.fn();
    renderLine({ variant, onRemove });

    await user.click(screen.getByRole('button', { name: 'Remove line' }));

    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it('with errors.quantity the field is aria-invalid and shows the message', () => {
    renderLine({
      variant,
      value: { ...foremanLine, quantity: '0' },
      errors: { quantity: 'Enter a quantity greater than 0' },
    });

    const quantity = screen.getByRole('textbox', { name: 'Quantity' });
    expect(quantity).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Enter a quantity greater than 0')).toBeVisible();
    expect(quantity).toHaveAccessibleDescription('Enter a quantity greater than 0');
    expect(screen.getByRole('textbox', { name: 'Rate' })).toHaveAttribute('aria-invalid', 'false');
  });

  it('marks every field listed in errors', () => {
    renderLine({
      variant,
      value: { ...emptyLine, category: 'OTHER' },
      errors: { category: 'Select a category', description: 'Description is required' },
    });

    expect(screen.getByRole('combobox', { name: 'Category' })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(screen.getByRole('textbox', { name: 'Description' })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(screen.getByText('Description is required')).toBeInTheDocument();
  });

  describe('readOnly', () => {
    it('has no textbox, combobox or "Remove line" button', () => {
      renderLine({ variant, readOnly: true, onRemove: () => {} });

      const group = screen.getByRole('group', { name: 'Line 1' });
      expect(within(group).queryAllByRole('textbox')).toEqual([]);
      expect(within(group).queryAllByRole('combobox')).toEqual([]);
      expect(within(group).queryAllByRole('spinbutton')).toEqual([]);
      expect(within(group).queryByRole('button', { name: 'Remove line' })).toBeNull();
      expect(within(group).queryAllByRole('button')).toEqual([]);
      expect(group.querySelectorAll('input, select, textarea')).toHaveLength(0);
    });

    it('shows category, description, quantity, hours, rate and total as text', () => {
      renderLine({ variant, readOnly: true });

      const group = screen.getByRole('group', { name: 'Line 1' });
      expect(within(group).getByText('Foreman')).toBeInTheDocument();
      expect(within(group).getByText('Foreman on night shift')).toBeInTheDocument();
      expect(within(group).getByText('1')).toBeInTheDocument();
      expect(within(group).getByText('6')).toBeInTheDocument();
      expect(within(group).getByText('$117.00')).toBeInTheDocument();
      expect(within(group).getByText('$702.00')).toBeInTheDocument();
    });

    it('empty description and hours show "—"; the total is quantity × rate', () => {
      const { container } = renderLine({
        variant,
        readOnly: true,
        value: { ...dumpsterLine, description: '', quantity: '2', rate: '150' },
      });

      expect(screen.getAllByText('—')).toHaveLength(2);
      expect(screen.getByText('Dumpster')).toBeInTheDocument();
      expect(screen.getByText('$150.00')).toBeInTheDocument();
      expect(screen.getByText('$300.00')).toBeInTheDocument();
      expect(container.textContent).not.toMatch(/null|undefined/);
    });
  });
});

describe('CostLineRow (6.3), row vs card', () => {
  it('row is the default', () => {
    renderLine();

    expect(screen.getByRole('group', { name: 'Line 1' })).toHaveAttribute('data-variant', 'row');
  });

  it('row hides the labels (the header is the column titles) and keeps them as accessible names', () => {
    const { container } = renderLine({ variant: 'row' });

    expect(container.querySelector('label')).toBeNull();
    for (const name of ['Description', 'Quantity', 'Hours', 'Rate']) {
      expect(screen.getByRole('textbox', { name })).toBeInTheDocument();
    }
    expect(screen.getByRole('combobox', { name: 'Category' })).toBeInTheDocument();
    expect(screen.queryByText('Line total')).toBeNull();
  });

  it('card shows the same fields with a visible label (getByLabelText)', () => {
    const { container } = renderLine({ variant: 'card' });

    const labels = [...container.querySelectorAll('label')].map((label) => label.textContent);
    for (const label of FIELD_LABELS) {
      expect(screen.getByLabelText(label)).toBeInTheDocument();
      expect(labels).toContain(label);
    }
    expect(screen.getByLabelText('Category').tagName).toBe('SELECT');
    expect(screen.getByLabelText('Quantity')).toHaveValue('1');
    expect(screen.getByLabelText('Hours')).toHaveValue('6');
    expect(screen.getByLabelText('Rate')).toHaveValue('117');
    expect(screen.getByLabelText('Description')).toHaveValue('Foreman on night shift');
    expect(screen.getByText('Line total')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Remove line' })).toBeInTheDocument();
  });

  it('card and row offer exactly the same controls', () => {
    const { unmount } = renderLine({ variant: 'row' });
    const rowGroup = screen.getByRole('group', { name: 'Line 1' });
    const rowControls = {
      comboboxes: within(rowGroup).getAllByRole('combobox').length,
      textboxes: within(rowGroup).getAllByRole('textbox').length,
      buttons: within(rowGroup)
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label')),
    };
    unmount();

    renderLine({ variant: 'card' });
    const cardGroup = screen.getByRole('group', { name: 'Line 1' });

    expect(within(cardGroup).getAllByRole('combobox')).toHaveLength(rowControls.comboboxes);
    expect(within(cardGroup).getAllByRole('textbox')).toHaveLength(rowControls.textboxes);
    expect(
      within(cardGroup)
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label')),
    ).toEqual(rowControls.buttons);
    expect(rowControls).toEqual({ comboboxes: 1, textboxes: 4, buttons: ['Remove line'] });
  });

  it('card in readOnly shows the field labels next to the values', () => {
    renderLine({ variant: 'card', readOnly: true });

    for (const label of [...FIELD_LABELS, 'Line total']) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });

  it('two lines are told apart by their lineLabel', () => {
    renderWithTheme(
      <>
        <CostLineRow value={foremanLine} lineLabel="Line 1" />
        <CostLineRow value={dumpsterLine} lineLabel="Line 2" />
      </>,
    );

    const second = screen.getByRole('group', { name: 'Line 2' });
    expect(within(second).getByRole('textbox', { name: 'Rate' })).toHaveValue('300.00');
    expect(within(second).getByText('$300.00')).toBeInTheDocument();
    expect(
      within(screen.getByRole('group', { name: 'Line 1' })).getByText('$702.00'),
    ).toBeInTheDocument();
  });

  it('exports the column template of the row, shared with the editor header', () => {
    expect(costLineColumns).toBe('150px minmax(140px, 1fr) 84px 84px 110px 110px 40px');
  });
});

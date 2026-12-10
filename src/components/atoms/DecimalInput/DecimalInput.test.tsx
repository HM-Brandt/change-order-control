import { useState } from 'react';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DecimalInput, type DecimalInputProps } from '@/components/atoms';
import { renderWithTheme } from '@/test/renderWithTheme';

type HarnessProps = Omit<DecimalInputProps, 'value' | 'onChange'> & {
  initialValue?: string;
  onChange: (value: string) => void;
};

/** The atom is controlled: the harness keeps the value so typing accumulates. */
function Harness({ initialValue = '', onChange, ...props }: HarnessProps) {
  const [value, setValue] = useState(initialValue);
  return (
    <DecimalInput
      {...props}
      value={value}
      onChange={(next) => {
        onChange(next);
        setValue(next);
      }}
    />
  );
}

describe('DecimalInput (5.2, D9, D10)', () => {
  it('is found by its label and has inputmode="decimal", type="text" and autocomplete off', () => {
    renderWithTheme(<DecimalInput label="Rate" value="" onChange={() => {}} />);

    const input = screen.getByLabelText('Rate');
    expect(input).toHaveAttribute('inputmode', 'decimal');
    expect(input).toHaveAttribute('type', 'text');
    expect(input).toHaveAttribute('autocomplete', 'off');
  });

  it('passes "117.50" to onChange exactly as typed, as a string', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn<(value: string) => void>();
    renderWithTheme(<Harness label="Rate" onChange={onChange} />);

    await user.type(screen.getByLabelText('Rate'), '117.50');

    expect(onChange).toHaveBeenLastCalledWith('117.50');
    expect(onChange.mock.calls.map(([value]) => value)).toEqual([
      '1',
      '11',
      '117',
      '117.',
      '117.5',
      '117.50',
    ]);
    for (const [value] of onChange.mock.calls) expect(typeof value).toBe('string');
    expect(screen.getByLabelText('Rate')).toHaveValue('117.50');
  });

  it.each(['1.', 'abc', '0.10', '-3'])(
    'does not filter or convert what was typed (%j)',
    async (text) => {
      const user = userEvent.setup();
      const onChange = vi.fn<(value: string) => void>();
      renderWithTheme(<Harness label="Quantity" onChange={onChange} />);

      await user.type(screen.getByLabelText('Quantity'), text);

      expect(onChange).toHaveBeenLastCalledWith(text);
    },
  );

  it('shows the value it receives', () => {
    renderWithTheme(<DecimalInput label="Rate" value="117.50" onChange={() => {}} />);

    expect(screen.getByLabelText('Rate')).toHaveValue('117.50');
  });

  it('with error shows the message and marks the input aria-invalid', () => {
    renderWithTheme(
      <DecimalInput
        label="Quantity"
        value="abc"
        onChange={() => {}}
        error="Enter a number"
        helperText="Hours or units"
      />,
    );

    const input = screen.getByLabelText('Quantity');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Enter a number')).toBeVisible();
    expect(input).toHaveAccessibleDescription('Enter a number');
    expect(screen.queryByText('Hours or units')).toBeNull();
  });

  it('without error is not aria-invalid and shows the helper text', () => {
    renderWithTheme(
      <DecimalInput label="Quantity" value="1" onChange={() => {}} helperText="Hours or units" />,
    );

    expect(screen.getByLabelText('Quantity')).toHaveAttribute('aria-invalid', 'false');
    expect(screen.getByText('Hours or units')).toBeInTheDocument();
  });

  it('shows the start adornment ("$")', () => {
    renderWithTheme(
      <DecimalInput label="Rate" value="117.50" onChange={() => {}} startAdornment="$" />,
    );

    expect(screen.getByText('$')).toBeInTheDocument();
    expect(screen.getByLabelText('Rate')).toHaveValue('117.50');
  });

  it('17.3: shows the end adornment ("%") after the input, and no "$"', () => {
    const { container } = renderWithTheme(
      <DecimalInput label="Percentage" value="5" onChange={() => {}} endAdornment="%" />,
    );

    const adornment = screen.getByText('%');
    expect(adornment.closest('.MuiInputAdornment-positionEnd')).not.toBeNull();
    expect(container.querySelector('.MuiInputAdornment-positionStart')).toBeNull();
    const input = screen.getByRole('textbox', { name: 'Percentage' });
    expect(input).toHaveValue('5');
    // The adornment comes after the input in the field.
    expect(
      input.compareDocumentPosition(adornment) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('without adornments renders none (endAdornment is optional and additive)', () => {
    const { container } = renderWithTheme(
      <DecimalInput label="Rate" value="" onChange={() => {}} />,
    );

    expect(container.querySelector('.MuiInputAdornment-root')).toBeNull();
  });

  it('with hideLabel has no visible label and keeps the accessible name', () => {
    const { container } = renderWithTheme(
      <DecimalInput label="Rate" hideLabel value="" onChange={() => {}} />,
    );

    expect(container.querySelector('label')).toBeNull();
    expect(screen.getByRole('textbox', { name: 'Rate' })).toHaveAttribute('inputmode', 'decimal');
  });

  it('calls onBlur when the field loses focus', async () => {
    const user = userEvent.setup();
    const onBlur = vi.fn();
    renderWithTheme(<DecimalInput label="Rate" value="" onChange={() => {}} onBlur={onBlur} />);

    await user.click(screen.getByLabelText('Rate'));
    await user.tab();

    expect(onBlur).toHaveBeenCalledTimes(1);
  });
});

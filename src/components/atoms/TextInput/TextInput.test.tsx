import { createRef, useState } from 'react';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TextInput, type TextInputProps } from '@/components/atoms';
import { renderWithTheme } from '@/test/renderWithTheme';

type HarnessProps = Omit<TextInputProps, 'value' | 'onChange'> & {
  onChange: (value: string) => void;
};

/** The atom is controlled: the harness keeps the value so typing accumulates. */
function Harness({ onChange, ...props }: HarnessProps) {
  const [value, setValue] = useState('');
  return (
    <TextInput
      {...props}
      value={value}
      onChange={(next) => {
        onChange(next);
        setValue(next);
      }}
    />
  );
}

describe('TextInput (5.2)', () => {
  it('is found by its visible label and shows its value', () => {
    renderWithTheme(
      <TextInput label="Description" value="Concrete saw rental" onChange={() => {}} />,
    );

    const input = screen.getByLabelText('Description');
    expect(input).toHaveValue('Concrete saw rental');
    expect(input).toHaveAttribute('type', 'text');
  });

  it('passes the text to onChange as typed', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn<(value: string) => void>();
    renderWithTheme(<Harness label="Description" onChange={onChange} />);

    await user.type(screen.getByLabelText('Description'), ' Saw 2 ');

    expect(onChange).toHaveBeenLastCalledWith(' Saw 2 ');
  });

  it('with hideLabel has no visible label and is found by role and name (search)', () => {
    const { container } = renderWithTheme(
      <TextInput
        label="Search jobs"
        hideLabel
        type="search"
        placeholder="Search by job # or name"
        value=""
        onChange={() => {}}
      />,
    );

    expect(container.querySelector('label')).toBeNull();
    const input = screen.getByRole('searchbox', { name: 'Search jobs' });
    expect(input).toHaveAttribute('placeholder', 'Search by job # or name');
  });

  it('with hideLabel and type text is a textbox named by the label', () => {
    renderWithTheme(<TextInput label="Filter" hideLabel value="" onChange={() => {}} />);

    expect(screen.getByRole('textbox', { name: 'Filter' })).toBeInTheDocument();
  });

  it('with error shows the message and marks the input aria-invalid', () => {
    renderWithTheme(
      <TextInput label="Username" value="" onChange={() => {}} error="Enter a username" required />,
    );

    const input = screen.getByRole('textbox', { name: /Username/ });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toBeRequired();
    expect(screen.getByText('Enter a username')).toBeVisible();
    expect(input).toHaveAccessibleDescription('Enter a username');
  });

  it('without error is not aria-invalid and shows the helper text', () => {
    renderWithTheme(
      <TextInput label="Description" value="" onChange={() => {}} helperText="Optional" />,
    );

    expect(screen.getByLabelText('Description')).toHaveAttribute('aria-invalid', 'false');
    expect(screen.getByText('Optional')).toBeInTheDocument();
  });

  it('renders a password field', () => {
    renderWithTheme(
      <TextInput
        label="Password"
        type="password"
        autoComplete="current-password"
        value="secret"
        onChange={() => {}}
      />,
    );

    const input = screen.getByLabelText('Password');
    expect(input).toHaveAttribute('type', 'password');
    expect(input).toHaveAttribute('autocomplete', 'current-password');
  });

  it('is disabled when disabled', () => {
    renderWithTheme(<TextInput label="Description" value="x" onChange={() => {}} disabled />);

    expect(screen.getByLabelText('Description')).toBeDisabled();
  });

  it('shows the start and end adornments', () => {
    renderWithTheme(
      <TextInput
        label="Search"
        value=""
        onChange={() => {}}
        startAdornment={<span>start-icon</span>}
        endAdornment={<button type="button">Clear search</button>}
      />,
    );

    expect(screen.getByText('start-icon')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clear search' })).toBeInTheDocument();
  });

  it('forwards name, id and inputRef to the <input>', () => {
    const ref = createRef<HTMLInputElement>();
    renderWithTheme(
      <TextInput
        label="Description"
        name="description"
        id="line-description"
        inputRef={ref}
        value=""
        onChange={() => {}}
      />,
    );

    const input = screen.getByLabelText('Description');
    expect(input).toHaveAttribute('name', 'description');
    expect(input).toHaveAttribute('id', 'line-description');
    expect(ref.current).toBe(input);
  });

  it('calls onBlur when the field loses focus', async () => {
    const user = userEvent.setup();
    const onBlur = vi.fn();
    renderWithTheme(<TextInput label="Description" value="" onChange={() => {}} onBlur={onBlur} />);

    await user.click(screen.getByLabelText('Description'));
    await user.tab();

    expect(onBlur).toHaveBeenCalledTimes(1);
  });
});

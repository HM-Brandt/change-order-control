import { useState } from 'react';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SearchField, type SearchFieldProps } from '@/components/molecules';
import { renderWithTheme } from '@/test/renderWithTheme';

type HarnessProps = Omit<SearchFieldProps, 'value' | 'onChange'> & {
  initialValue?: string;
  onChange: (value: string) => void;
};

/** The molecule is controlled: the harness keeps the value, like the page does with `?q=`. */
function Harness({ initialValue = '', onChange, ...props }: HarnessProps) {
  const [value, setValue] = useState(initialValue);
  return (
    <SearchField
      {...props}
      value={value}
      onChange={(next) => {
        onChange(next);
        setValue(next);
      }}
    />
  );
}

describe('SearchField (6.1)', () => {
  it('is a searchbox named by its label, with the placeholder', () => {
    renderWithTheme(
      <SearchField
        label="Search jobs"
        placeholder="Search job #, name or address"
        value=""
        onChange={() => {}}
      />,
    );

    const input = screen.getByRole('searchbox', { name: 'Search jobs' });
    expect(input).toHaveAttribute('placeholder', 'Search job #, name or address');
    expect(input).toHaveValue('');
  });

  it('has no clear button while the value is empty', () => {
    renderWithTheme(<SearchField label="Search jobs" value="" onChange={() => {}} />);

    expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull();
  });

  it('shows the clear button when there is text', () => {
    renderWithTheme(<SearchField label="Search jobs" value="2408" onChange={() => {}} />);

    expect(screen.getByRole('searchbox', { name: 'Search jobs' })).toHaveValue('2408');
    expect(screen.getByRole('button', { name: 'Clear search' })).toBeInTheDocument();
  });

  it('clearing calls onChange("") once', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn<(value: string) => void>();
    renderWithTheme(<SearchField label="Search jobs" value="2408" onChange={onChange} />);

    await user.click(screen.getByRole('button', { name: 'Clear search' }));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('');
  });

  it('after clearing, the field is empty, the button is gone and the focus is back on the input', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn<(value: string) => void>();
    renderWithTheme(<Harness label="Search jobs" initialValue="2408" onChange={onChange} />);

    await user.click(screen.getByRole('button', { name: 'Clear search' }));

    const input = screen.getByRole('searchbox', { name: 'Search jobs' });
    expect(input).toHaveValue('');
    expect(input).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull();
  });

  it('passes the text to onChange as typed', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn<(value: string) => void>();
    renderWithTheme(<Harness label="Search jobs" onChange={onChange} />);

    await user.type(screen.getByRole('searchbox', { name: 'Search jobs' }), '2408');

    expect(onChange).toHaveBeenLastCalledWith('2408');
    expect(screen.getByRole('button', { name: 'Clear search' })).toBeInTheDocument();
  });

  it('with autoFocus focuses the input on mount', () => {
    renderWithTheme(<SearchField label="Search jobs" value="" onChange={() => {}} autoFocus />);

    expect(screen.getByRole('searchbox', { name: 'Search jobs' })).toHaveFocus();
  });

  it('without autoFocus does not take the focus', () => {
    renderWithTheme(<SearchField label="Search jobs" value="" onChange={() => {}} />);

    expect(screen.getByRole('searchbox', { name: 'Search jobs' })).not.toHaveFocus();
  });
});

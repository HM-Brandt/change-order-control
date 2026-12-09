import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SelectInput, type SelectOption } from '@/components/atoms';
import { renderWithTheme } from '@/test/renderWithTheme';
import type { CostCategory } from '@/types';

const options: SelectOption<CostCategory>[] = [
  { value: 'FOREMAN', label: 'Foreman' },
  { value: 'LABOR', label: 'Labor' },
  { value: 'EQUIPMENT', label: 'Equipment' },
];

describe('SelectInput (5.2, D12)', () => {
  it('is a native select found by its label, with the options it receives', () => {
    renderWithTheme(
      <SelectInput<CostCategory>
        label="Category"
        value="LABOR"
        onChange={() => {}}
        options={options}
      />,
    );

    const select = screen.getByLabelText('Category');
    expect(select.tagName).toBe('SELECT');
    expect(screen.getByRole('combobox', { name: 'Category' })).toBe(select);
    expect(
      within(select)
        .getAllByRole('option')
        .map((option) => [option.getAttribute('value'), option.textContent]),
    ).toEqual([
      ['FOREMAN', 'Foreman'],
      ['LABOR', 'Labor'],
      ['EQUIPMENT', 'Equipment'],
    ]);
    expect(select).toHaveValue('LABOR');
  });

  it('calls onChange with the value of the chosen option', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn<(value: CostCategory) => void>();
    renderWithTheme(
      <SelectInput<CostCategory>
        label="Category"
        value=""
        placeholder="Select a category"
        onChange={onChange}
        options={options}
      />,
    );

    await user.selectOptions(screen.getByLabelText('Category'), 'LABOR');

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('LABOR');
  });

  it('also selects by the visible label', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn<(value: CostCategory) => void>();
    renderWithTheme(
      <SelectInput<CostCategory>
        label="Category"
        value="FOREMAN"
        onChange={onChange}
        options={options}
      />,
    );

    await user.selectOptions(screen.getByLabelText('Category'), 'Equipment');

    expect(onChange).toHaveBeenCalledWith('EQUIPMENT');
  });

  it('with value "" shows a disabled placeholder option', () => {
    renderWithTheme(
      <SelectInput<CostCategory>
        label="Category"
        value=""
        placeholder="Select a category"
        onChange={() => {}}
        options={options}
      />,
    );

    const select = screen.getByLabelText('Category');
    const placeholder = screen.getByRole('option', { name: 'Select a category' });
    expect(placeholder).toBeDisabled();
    expect(placeholder).toHaveValue('');
    expect(select).toHaveValue('');
  });

  it('with a value has no placeholder option', () => {
    renderWithTheme(
      <SelectInput<CostCategory>
        label="Category"
        value="FOREMAN"
        placeholder="Select a category"
        onChange={() => {}}
        options={options}
      />,
    );

    expect(screen.queryByRole('option', { name: 'Select a category' })).toBeNull();
    expect(screen.getAllByRole('option')).toHaveLength(3);
  });

  it('with error shows the message and marks the select aria-invalid', () => {
    renderWithTheme(
      <SelectInput<CostCategory>
        label="Category"
        value=""
        placeholder="Select a category"
        error="Choose a category"
        onChange={() => {}}
        options={options}
      />,
    );

    const select = screen.getByLabelText('Category');
    expect(select).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Choose a category')).toBeVisible();
    expect(select).toHaveAccessibleDescription('Choose a category');
  });

  it('without error is not aria-invalid', () => {
    renderWithTheme(
      <SelectInput<CostCategory>
        label="Category"
        value="LABOR"
        onChange={() => {}}
        options={options}
      />,
    );

    expect(screen.getByLabelText('Category')).toHaveAttribute('aria-invalid', 'false');
  });

  it('with hideLabel has no visible label and keeps the accessible name', () => {
    const { container } = renderWithTheme(
      <SelectInput<CostCategory>
        label="Category"
        hideLabel
        value="LABOR"
        onChange={() => {}}
        options={options}
      />,
    );

    expect(container.querySelector('label')).toBeNull();
    expect(screen.getByRole('combobox', { name: 'Category' })).toHaveValue('LABOR');
  });
});

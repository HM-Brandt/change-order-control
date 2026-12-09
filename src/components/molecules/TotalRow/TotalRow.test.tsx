import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TotalRow } from '@/components/molecules';
import { renderWithTheme } from '@/test/renderWithTheme';

describe('TotalRow (6.1)', () => {
  it('shows the label and the subtotal $1,722.00 (702 + 1,020)', () => {
    const { container } = renderWithTheme(<TotalRow label="Subtotal" value="1722" />);

    expect(screen.getByText('Subtotal')).toBeInTheDocument();
    expect(screen.getByText('$1,722.00')).toBeInTheDocument();
    expect(container).toHaveTextContent(/^Subtotal\$1,722\.00$/);
  });

  it('shows the order total $2,782.00 with emphasis="total"', () => {
    renderWithTheme(<TotalRow label="Order total" value="2782" emphasis="total" />);

    expect(screen.getByText('Order total')).toBeInTheDocument();
    expect(screen.getByText('$2,782.00')).toBeInTheDocument();
  });

  it('accepts a number and rounds to cents', () => {
    renderWithTheme(<TotalRow label="Subtotal" value={149.99} />);

    expect(screen.getByText('$149.99')).toBeInTheDocument();
  });

  it('shows $0.00 for zero', () => {
    renderWithTheme(<TotalRow label="Subtotal" value="0" />);

    expect(screen.getByText('$0.00')).toBeInTheDocument();
  });
});

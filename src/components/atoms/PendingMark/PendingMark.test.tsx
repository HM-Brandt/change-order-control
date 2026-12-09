import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PendingMark } from '@/components/atoms';
import { renderWithTheme } from '@/test/renderWithTheme';

// warning.main is workZone #C2410C in the theme, the same orange as the "pending costs" plate.
const WORK_ZONE = 'rgb(194, 65, 12)';

describe('PendingMark (13.2)', () => {
  it('shows its label, nothing else as text', () => {
    const { container } = renderWithTheme(<PendingMark label="Pending" />);

    expect(screen.getByText('Pending')).toBeInTheDocument();
    expect(container).toHaveTextContent(/^Pending$/);
  });

  it('the label is orange (warning.main) at weight 600', () => {
    renderWithTheme(<PendingMark label="Pending" />);

    const label = screen.getByText('Pending');
    expect(label.tagName).toBe('SPAN');
    expect(label).toHaveStyle({ color: WORK_ZONE, fontWeight: '600' });
  });

  it('has an 8×8 orange square marker hidden from assistive technology', () => {
    const { container } = renderWithTheme(<PendingMark label="Unsaved changes" />);

    const marker = container.querySelector<HTMLElement>('[aria-hidden="true"]');
    expect(marker).not.toBeNull();
    expect(marker).toBeEmptyDOMElement();
    expect(marker).toHaveStyle({
      width: '8px',
      height: '8px',
      backgroundColor: WORK_ZONE,
      borderRadius: '1px',
    });
    // The marker comes before the text.
    expect(marker?.nextElementSibling).toHaveTextContent('Unsaved changes');
  });

  it('is not a plate: no Chip and no role, only inline text', () => {
    const { container } = renderWithTheme(<PendingMark label="Pending" />);

    expect(container.querySelector('.MuiChip-root')).toBeNull();
    expect(container.querySelector('[data-tone]')).toBeNull();
    const root = container.firstElementChild as HTMLElement;
    expect(root.tagName).toBe('SPAN');
    expect(root).toHaveStyle({ display: 'inline-flex' });
  });
});

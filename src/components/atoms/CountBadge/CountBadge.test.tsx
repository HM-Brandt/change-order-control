import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CountBadge } from '@/components/atoms';
import { renderWithTheme } from '@/test/renderWithTheme';

// The orange plate is warning.main (workZone #C2410C) in the theme.
const WORK_ZONE = 'rgb(194, 65, 12)';

describe('CountBadge (5.3)', () => {
  it('with count > 0 shows the orange pending plate with its label', () => {
    const { container } = renderWithTheme(<CountBadge count={2} label="2 pending costs" />);

    const badge = container.querySelector<HTMLElement>('[data-tone]');
    expect(badge).toHaveAttribute('data-tone', 'pending');
    expect(badge).toHaveTextContent(/^2 pending costs$/);
    expect(badge).toHaveClass('MuiChip-filled', 'MuiChip-colorWarning');
    expect(badge).toHaveStyle({ backgroundColor: WORK_ZONE });
  });

  it('with count > 0 ignores zeroLabel', () => {
    renderWithTheme(<CountBadge count={1} label="1 pending cost" zeroLabel="All costed" />);

    expect(screen.getByText('1 pending cost')).toBeInTheDocument();
    expect(screen.queryByText('All costed')).toBeNull();
  });

  it('with count 0 and zeroLabel shows a neutral outlined "done" chip, not orange', () => {
    const { container } = renderWithTheme(
      <CountBadge count={0} label="0 pending costs" zeroLabel="All costed" />,
    );

    const badge = container.querySelector<HTMLElement>('[data-tone]');
    expect(badge).toHaveAttribute('data-tone', 'done');
    expect(badge).toHaveTextContent(/^All costed$/);
    expect(badge).toHaveClass('MuiChip-outlined');
    expect(badge).not.toHaveClass('MuiChip-colorWarning');
    expect(badge).not.toHaveStyle({ backgroundColor: WORK_ZONE });
    expect(screen.queryByText('0 pending costs')).toBeNull();
  });

  it('with count 0 and no zeroLabel renders nothing', () => {
    const { container } = renderWithTheme(<CountBadge count={0} label="0 pending costs" />);

    expect(container).toBeEmptyDOMElement();
  });
});

import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { UserAvatar } from '@/components/atoms';
import { renderWithTheme } from '@/test/renderWithTheme';

// primary.main (guideGreen #00704A) and primary.contrastText (signWhite) in the theme.
const GUIDE_GREEN = 'rgb(0, 112, 74)';
const SIGN_WHITE = 'rgb(255, 255, 255)';

describe('UserAvatar (header-title-user-home 1.2)', () => {
  it.each([
    ['Glen Harper', 'GH'],
    ['Dana Marie Whitfield', 'DW'],
    ['boss@example.com', 'B'],
  ])('%s shows the initials %s', (name, initials) => {
    const { container } = renderWithTheme(<UserAvatar name={name} />);

    expect(container.textContent).toBe(initials);
  });

  it('is a 32 px circle with the primary colors of the theme', () => {
    renderWithTheme(<UserAvatar name="Glen Harper" />);

    expect(screen.getByText('GH')).toHaveStyle({
      width: '32px',
      height: '32px',
      borderRadius: '50%',
      backgroundColor: GUIDE_GREEN,
      color: SIGN_WHITE,
    });
  });

  it('is hidden from assistive tech: the name is next to it', () => {
    renderWithTheme(<UserAvatar name="Glen Harper" />);

    expect(screen.getByText('GH')).toHaveAttribute('aria-hidden', 'true');
  });
});

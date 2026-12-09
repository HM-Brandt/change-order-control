import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BrandLogo } from '@/components/atoms';
import { renderWithTheme } from '@/test/renderWithTheme';

describe('BrandLogo (14.2)', () => {
  it('is an image with the alt "HM Brandt Demolition"', () => {
    renderWithTheme(<BrandLogo />);

    const logo = screen.getByRole('img', { name: 'HM Brandt Demolition' });
    expect(logo.tagName).toBe('IMG');
    expect(logo).toHaveAttribute('alt', 'HM Brandt Demolition');
  });

  it('points to the bundled hmbLogo.png', () => {
    renderWithTheme(<BrandLogo />);

    expect(screen.getByRole('img', { name: 'HM Brandt Demolition' }).getAttribute('src')).toMatch(
      /hmbLogo.*\.png$/,
    );
  });

  it('keeps its natural width (width auto), so it never stretches', () => {
    renderWithTheme(<BrandLogo />);

    expect(screen.getByRole('img', { name: 'HM Brandt Demolition' })).toHaveStyle({
      width: 'auto',
      display: 'block',
    });
  });
});

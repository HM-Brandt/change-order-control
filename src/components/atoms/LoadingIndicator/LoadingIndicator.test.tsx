import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LoadingIndicator } from '@/components/atoms';
import { renderWithTheme } from '@/test/renderWithTheme';

describe('LoadingIndicator (5.3)', () => {
  it('is a progressbar named "Loading…" by default, without visible text', () => {
    renderWithTheme(<LoadingIndicator />);

    expect(screen.getByRole('progressbar', { name: 'Loading…' })).toBeInTheDocument();
    expect(screen.queryByText('Loading…')).toBeNull();
  });

  it('uses a custom label as the accessible name', () => {
    renderWithTheme(<LoadingIndicator label="Loading reports…" />);

    expect(screen.getByRole('progressbar', { name: 'Loading reports…' })).toBeInTheDocument();
    expect(screen.queryByRole('progressbar', { name: 'Loading…' })).toBeNull();
  });

  it('is 40 px by default and 20 px when small', () => {
    const { unmount } = renderWithTheme(<LoadingIndicator />);
    expect(screen.getByRole('progressbar')).toHaveStyle({ width: '40px', height: '40px' });
    unmount();

    renderWithTheme(<LoadingIndicator size="small" />);
    expect(screen.getByRole('progressbar')).toHaveStyle({ width: '20px', height: '20px' });
  });

  it('with showLabel shows the text next to the spinner, announced once', () => {
    renderWithTheme(<LoadingIndicator label="Loading reports…" showLabel />);

    const text = screen.getByText('Loading reports…');
    expect(text).toBeVisible();
    expect(text).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getAllByRole('progressbar', { name: 'Loading reports…' })).toHaveLength(1);
  });
});

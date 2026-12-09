import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CenteredLayout } from '@/components/layouts';
import { renderWithTheme } from '@/test/renderWithTheme';

describe('CenteredLayout (8.1)', () => {
  it('renders its children (inside AppLayout, without fullViewport)', () => {
    renderWithTheme(
      <CenteredLayout>
        <h1>Change Order not found</h1>
      </CenteredLayout>,
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'Change Order not found' }),
    ).toBeInTheDocument();
  });

  it('renders its children with fullViewport', () => {
    renderWithTheme(
      <CenteredLayout fullViewport>
        <h1>Dev sign-in</h1>
      </CenteredLayout>,
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Dev sign-in' })).toBeInTheDocument();
  });
});

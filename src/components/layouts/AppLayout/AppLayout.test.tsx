import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppLayout } from '@/components/layouts';
import { mockMatchMedia } from '@/test/mockMatchMedia';
import { renderWithTheme } from '@/test/renderWithTheme';

const logo = (banner: HTMLElement) =>
  within(banner).getByRole('img', { name: 'HM Brandt Demolition' });

let restoreMatchMedia: (() => void) | undefined;
afterEach(() => {
  restoreMatchMedia?.();
  restoreMatchMedia = undefined;
});

describe('AppLayout (8.1, 14.2)', () => {
  it('shows the logo in the header, the header actions and the children inside main', () => {
    renderWithTheme(
      <AppLayout headerActions={<span>Mock costs</span>}>
        <h1>Change Orders</h1>
      </AppLayout>,
    );

    const banner = screen.getByRole('banner');
    expect(logo(banner)).toBeInTheDocument();
    expect(within(banner).getByText('Mock costs')).toBeInTheDocument();

    const main = screen.getByRole('main');
    expect(
      within(main).getByRole('heading', { level: 1, name: 'Change Orders' }),
    ).toBeInTheDocument();
    // The header sits outside main.
    expect(main).not.toContainElement(banner);
  });

  it('without header actions nor onSignOut shows only the logo in the header', () => {
    renderWithTheme(
      <AppLayout>
        <p>Content</p>
      </AppLayout>,
    );

    const banner = screen.getByRole('banner');
    expect(logo(banner)).toBeInTheDocument();
    expect(banner.textContent).toBe('');
    expect(within(banner).queryByRole('button')).toBeNull();
    expect(screen.queryByText('Mock costs')).toBeNull();
    expect(within(screen.getByRole('main')).getByText('Content')).toBeInTheDocument();
  });

  it('without children renders the child route through the Outlet', async () => {
    const router = createMemoryRouter(
      [
        {
          element: <AppLayout />,
          children: [{ index: true, element: <h1>Child route</h1> }],
        },
      ],
      { initialEntries: ['/'] },
    );
    renderWithTheme(<RouterProvider router={router} />);

    const main = await screen.findByRole('main');
    expect(
      within(main).getByRole('heading', { level: 1, name: 'Child route' }),
    ).toBeInTheDocument();
    expect(logo(screen.getByRole('banner'))).toBeInTheDocument();
  });

  it('passes userName and onSignOut to the header as they are', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    const onSignOut = vi.fn();
    const user = userEvent.setup();
    renderWithTheme(
      <AppLayout userName="boss@example.com" onSignOut={onSignOut}>
        <p>Content</p>
      </AppLayout>,
    );

    const banner = screen.getByRole('banner');
    expect(within(banner).getByText('boss@example.com')).toBeInTheDocument();
    await user.click(within(banner).getByRole('button', { name: 'Sign out' }));
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });
});

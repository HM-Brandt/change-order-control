import Button from '@mui/material/Button';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { renderWithTheme } from '@/test/renderWithTheme';
import { Providers } from './providers';
import { RouterLinkBehavior } from './RouterLinkBehavior';

// React Router's <Link> throws outside a router, so rendering without one proves the
// component chose a plain <a>.
describe('RouterLinkBehavior (9.5)', () => {
  it.each([
    'https://example.com/report',
    'http://example.com',
    'mailto:manager@example.com',
    'tel:+15555550100',
    '//cdn.example.com/file.pdf',
    '#tasks',
  ])('renders %s as a plain <a> without needing a router', (href) => {
    render(<RouterLinkBehavior href={href}>Go</RouterLinkBehavior>);

    expect(screen.getByRole('link', { name: 'Go' })).toHaveAttribute('href', href);
  });

  it('an app path is a router Link: it adds the basename and navigates inside the SPA', async () => {
    const user = userEvent.setup();
    const router = createMemoryRouter(
      [
        {
          path: '/',
          element: <RouterLinkBehavior href="/change-orders/20">Open</RouterLinkBehavior>,
        },
        { path: '/change-orders/:id', element: <h1>Detail</h1> },
      ],
      { basename: '/coc', initialEntries: ['/coc/'] },
    );
    render(<RouterProvider router={router} />);

    const link = screen.getByRole('link', { name: 'Open' });
    expect(link).toHaveAttribute('href', '/coc/change-orders/20');

    await user.click(link);

    expect(await screen.findByRole('heading', { name: 'Detail' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/coc/change-orders/20');
    expect(router.state.historyAction).toBe('PUSH');
  });

  it('an app path outside a router throws (it is a Link, not an <a>)', () => {
    // React logs the render error; the assertion is that the render fails.
    const consoleError = console.error;
    console.error = () => {};
    try {
      expect(() =>
        render(<RouterLinkBehavior href="/change-orders/20">Open</RouterLinkBehavior>),
      ).toThrow();
    } finally {
      console.error = consoleError;
    }
  });
});

describe('App theme: MUI Button href goes through RouterLinkBehavior (9.5)', () => {
  it('in Providers, <Button href="/change-orders/20"> navigates as a SPA and respects the basename', async () => {
    const user = userEvent.setup();
    const router = createMemoryRouter(
      [
        { path: '/', element: <Button href="/change-orders/20">Open</Button> },
        { path: '/change-orders/:id', element: <h1>Detail</h1> },
      ],
      { basename: '/coc', initialEntries: ['/coc/'] },
    );
    render(
      <Providers>
        <RouterProvider router={router} />
      </Providers>,
    );

    const link = screen.getByRole('link', { name: 'Open' });
    expect(link).toHaveAttribute('href', '/coc/change-orders/20');

    await user.click(link);

    expect(await screen.findByRole('heading', { name: 'Detail' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/coc/change-orders/20');
  });

  it.each(['https://example.com/help', '#tasks'])(
    'in Providers, <Button href="%s"> stays a plain <a> (renders without a router)',
    (href) => {
      render(
        <Providers>
          <Button href={href}>Help</Button>
        </Providers>,
      );

      expect(screen.getByRole('link', { name: 'Help' })).toHaveAttribute('href', href);
    },
  );

  it('the base theme (renderWithTheme, catalog) keeps a native <a> and needs no router', () => {
    renderWithTheme(<Button href="/change-orders/20">Open</Button>);

    expect(screen.getByRole('link', { name: 'Open' })).toHaveAttribute('href', '/change-orders/20');
  });
});

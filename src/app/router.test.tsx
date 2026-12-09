import { render, screen, within } from '@testing-library/react';
import { setupServer } from 'msw/node';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { listHandlers } from '@/test/listServer';
import { PRELOAD_TIMEOUT, preloadRoutePages } from '@/test/preloadPages';
import { Providers } from './providers';
import { createQueryClient } from './queryClient';
import { routes } from './router';

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <Providers queryClient={createQueryClient()}>
      <RouterProvider router={router} />
    </Providers>,
  );
}

// The list page (group 9) loads jobs, employees and /change-order/all.
const server = setupServer(...listHandlers());

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

// The lazy catalog chunk pulls in every atom and its MUI icons. On a cold transform cache, with the
// other suites running in parallel, the first import can take longer than the default 5 s test
// timeout, so it is warmed up once here.
beforeAll(async () => {
  await import('@/catalog/CatalogPage');
}, 60_000);

// The pages are lazy chunks (12.5): load them once, so the tests wait for data, not for the transform.
beforeAll(preloadRoutePages, PRELOAD_TIMEOUT);

describe('routes', () => {
  afterEach(() => {
    localStorage.clear();
  });

  it('shows the job list at / with a session', async () => {
    localStorage.setItem('auth_token', 'test-token');
    renderAt('/');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Change orders by job' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('region', { name: 'Jobs with change orders' }, { timeout: 5000 }),
    ).toBeInTheDocument();
  });

  // 12.5: the pages are lazy, so the first load of the app shows the router's hydrate fallback
  // (RouteFallback, a full-screen spinner without the app header) and then the page.
  it('on the first load shows the RouteFallback spinner and then the page (12.5)', async () => {
    localStorage.setItem('auth_token', 'test-token');
    renderAt('/');

    // Synchronously after the first render: the `lazy` route has not resolved yet.
    expect(screen.getByRole('progressbar', { name: 'Loading…' })).toBeInTheDocument();
    expect(screen.queryByRole('banner')).toBeNull();
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Change orders by job' }),
    ).toBeInTheDocument();
    // The header shows the logo (14.2).
    expect(
      within(screen.getByRole('banner')).getByRole('img', { name: 'HM Brandt Demolition' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('progressbar', { name: 'Loading…' })).toBeNull();
    // Let the list arrive, so no request is still in flight when the test ends.
    expect(
      await screen.findByRole('region', { name: 'Jobs with change orders' }, { timeout: 5000 }),
    ).toBeInTheDocument();
  });

  it('shows the detail of the id at /change-orders/20 with a session', async () => {
    localStorage.setItem('auth_token', 'test-token');
    renderAt('/change-orders/20');
    // Change Order 20 belongs to job 7: the h1 is the job name (group 10).
    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: 'Riverside Warehouse' },
        { timeout: 5000 },
      ),
    ).toBeInTheDocument();
    // The id of the route is the one shown in the header's ID.
    const idLabel = screen.getByText('ID', { selector: 'dt' });
    expect(idLabel.nextElementSibling).toHaveTextContent(/^20$/);
  });

  // The catalog also renders every organism (group 7): with the whole suite in parallel the render
  // alone can pass the default 5 s, so this test (and only this one) gets 15 s.
  it('lazy-loads the component catalog at /_catalog in dev', async () => {
    expect(import.meta.env.DEV).toBe(true);
    renderAt('/_catalog');
    // The lazy chunk pulls in the whole catalog; on a cold transform cache it can take over the default 1 s.
    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: 'Component catalog' },
        { timeout: 10_000 },
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Catalog sections' })).toBeInTheDocument();
  }, 15_000);
});

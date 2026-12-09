import { render, screen, within } from '@testing-library/react';
import { setupServer } from 'msw/node';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { listHandlers } from '@/test/listServer';
import { PRELOAD_TIMEOUT, preloadRoutePages } from '@/test/preloadPages';

// router.tsx reads `env.mockCosts` / `env.mockApi` when the module loads, so the tests own a mutable copy and
// import a fresh router for every case.
const mockEnv = vi.hoisted(() => ({
  gatewayUrl: '',
  jobManagementUrl: '',
  loginUrl: '',
  mockCosts: false,
  mockApi: false,
  routerBasename: '/',
}));
vi.mock('@/lib/env', () => ({ env: mockEnv }));

// The list page (group 9) loads jobs, employees and /change-order/all.
const server = setupServer(...listHandlers());

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

async function loadApp() {
  vi.resetModules();
  const { Providers } = await import('./providers');
  const { createQueryClient } = await import('./queryClient');
  const { routes } = await import('./router');
  // The pages are lazy chunks (12.5) and resetModules drops them: load them again into the fresh
  // registry, so the router's `lazy` resolves at once instead of outlasting the findBy timeout.
  await preloadRoutePages();
  return { Providers, createQueryClient, routes };
}

async function renderListWithSession() {
  localStorage.setItem('auth_token', 'test-token');
  const app = await loadApp();
  const router = createMemoryRouter(app.routes, { initialEntries: ['/'] });
  render(
    <app.Providers queryClient={app.createQueryClient()}>
      <RouterProvider router={router} />
    </app.Providers>,
  );
  await screen.findByRole('heading', { level: 1, name: 'Change orders by job' });
  // Wait for the list too, so no request is still in flight when the test ends.
  await screen.findByRole('region', { name: 'Jobs with change orders' }, { timeout: 5000 });
}

// The first import of the app (MUI, router, data layer) is transformed on demand and can take longer
// than the default 5 s test timeout when the other suites run in parallel. Warm it up once,
// together with the lazy chip chunk.
beforeAll(async () => {
  await loadApp();
  await import('./MockCostsChip');
}, PRELOAD_TIMEOUT);

afterEach(() => {
  mockEnv.mockCosts = false;
  mockEnv.mockApi = false;
  localStorage.clear();
});

describe('router: AppLayout header actions (8.1)', () => {
  it('with the costs mock on, shows the "Mock costs" chip in the header', async () => {
    expect(import.meta.env.DEV).toBe(true);
    mockEnv.mockCosts = true;
    await renderListWithSession();

    const banner = screen.getByRole('banner');
    expect(await within(banner).findByText('Mock costs')).toBeInTheDocument();
    expect(within(banner).getByRole('img', { name: 'HM Brandt Demolition' })).toBeInTheDocument();
    // The page renders inside the layout's main, under the header.
    expect(
      within(screen.getByRole('main')).getByRole('heading', {
        level: 1,
        name: 'Change orders by job',
      }),
    ).toBeInTheDocument();
  });

  it('with the costs mock off, the header has no "Mock costs" chip', async () => {
    mockEnv.mockCosts = false;
    await renderListWithSession();

    const banner = screen.getByRole('banner');
    expect(within(banner).getByRole('img', { name: 'HM Brandt Demolition' })).toBeInTheDocument();
    expect(within(banner).queryByText('Mock costs')).toBeNull();
    expect(screen.queryByText('Mock costs')).toBeNull();
    expect(screen.queryByText('Mock API')).toBeNull();
  });

  // 12.4: in the e2e "mock API" mode (VITE_MOCK_API, with VITE_MOCK_COSTS too in .env.e2e) the
  // chip says "Mock API".
  it('with the whole API mocked, the chip says "Mock API"', async () => {
    mockEnv.mockApi = true;
    mockEnv.mockCosts = true;
    await renderListWithSession();

    const banner = screen.getByRole('banner');
    expect(await within(banner).findByText('Mock API')).toBeInTheDocument();
    expect(within(banner).queryByText('Mock costs')).toBeNull();
  });

  it('with only VITE_MOCK_API on, the chip still shows and says "Mock API"', async () => {
    mockEnv.mockApi = true;
    await renderListWithSession();

    expect(await within(screen.getByRole('banner')).findByText('Mock API')).toBeInTheDocument();
  });
});

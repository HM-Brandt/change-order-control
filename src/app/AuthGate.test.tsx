import { act, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { QueryClient } from '@tanstack/react-query';
import type { SessionEndReason } from '@/auth';

// `env` is read when `@/lib/env` is imported, so the tests own a mutable copy.
const mockEnv = vi.hoisted(() => ({
  gatewayUrl: '',
  jobManagementUrl: '',
  loginUrl: 'https://login.example.com/sign-in',
  mockCosts: false,
  routerBasename: '/',
}));
vi.mock('@/lib/env', () => ({ env: mockEnv }));

const LOGIN_URL = 'https://login.example.com/sign-in';

// The session keeps its state in module variables: fresh app modules for every test.
async function loadApp() {
  vi.resetModules();
  const { AuthGate } = await import('./AuthGate');
  const { Providers } = await import('./providers');
  const { createQueryClient } = await import('./queryClient');
  const { routes } = await import('./router');
  const auth = await import('@/auth');
  return { AuthGate, Providers, createQueryClient, routes, ...auth };
}

// The first import of the app (MUI, router, data layer) is transformed on demand and can take longer
// than the default 5 s test timeout when the other suites run in parallel. Warm it up once.
// The lazy catalog chunk (every atom and its MUI icons) is warmed up too, for the /_catalog test.
beforeAll(async () => {
  await loadApp();
  await import('@/catalog/CatalogPage');
}, 60_000);

type App = Awaited<ReturnType<typeof loadApp>>;

function gatedRoutes(AuthGate: App['AuthGate']): RouteObject[] {
  return [
    {
      element: <AuthGate />,
      children: [{ index: true, element: <h1>Protected content</h1> }],
    },
  ];
}

function renderGate(app: App, queryClient: QueryClient = app.createQueryClient()) {
  const router = createMemoryRouter(gatedRoutes(app.AuthGate), { initialEntries: ['/'] });
  render(
    <app.Providers queryClient={queryClient}>
      <RouterProvider router={router} />
    </app.Providers>,
  );
}

let assign: ReturnType<typeof vi.fn>;
const cleanups: Array<() => void> = [];

beforeEach(() => {
  localStorage.clear();
  mockEnv.loginUrl = LOGIN_URL;
  assign = vi.fn();
  vi.stubGlobal('location', { ...window.location, assign });
});

afterEach(() => {
  while (cleanups.length) cleanups.pop()?.();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('AuthGate', () => {
  it('with auth_token shows the app without asking for credentials', async () => {
    localStorage.setItem('auth_token', 'access-1');
    const app = await loadApp();
    renderGate(app);

    expect(await screen.findByRole('heading', { name: 'Protected content' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Sign in' })).not.toBeInTheDocument();
    expect(assign).not.toHaveBeenCalled();
  });

  describe('without auth_token in production', () => {
    beforeEach(() => {
      vi.stubEnv('DEV', false);
    });

    it('redirects to VITE_LOGIN_URL and does not show the dev sign-in', async () => {
      const app = await loadApp();
      renderGate(app);

      expect(await screen.findByRole('status')).toHaveTextContent('Redirecting to sign in…');
      expect(assign).toHaveBeenCalledTimes(1);
      expect(assign).toHaveBeenCalledWith(LOGIN_URL);
      expect(screen.queryByRole('heading', { name: 'Sign in' })).not.toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'Protected content' })).not.toBeInTheDocument();
    });

    it('without a login URL shows an alert and does not redirect', async () => {
      mockEnv.loginUrl = '';
      const app = await loadApp();
      renderGate(app);

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Sign-in is not configured. Set VITE_LOGIN_URL.',
      );
      expect(assign).not.toHaveBeenCalled();
      expect(screen.queryByRole('heading', { name: 'Sign in' })).not.toBeInTheDocument();
    });
  });

  it('without auth_token in dev loads the DevLoginPage sign-in form', async () => {
    expect(import.meta.env.DEV).toBe(true);
    const app = await loadApp();
    renderGate(app);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Sign in' }, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
    // No session ended in this tab, so there is no expiry notice.
    expect(screen.queryByText('Your session has expired. Sign in again.')).not.toBeInTheDocument();
    expect(assign).not.toHaveBeenCalled();
  });

  it('without auth_token clears the query cache of the previous session', async () => {
    const app = await loadApp();
    const queryClient = app.createQueryClient();
    queryClient.setQueryData(['change-orders', 20], { id: 20 });
    renderGate(app, queryClient);

    await screen.findByRole('heading', { level: 1, name: 'Sign in' }, { timeout: 5000 });
    expect(queryClient.getQueryData(['change-orders', 20])).toBeUndefined();
  });

  it('auth_token removed in another tab: emits session-ending and shows the expired notice', async () => {
    localStorage.setItem('auth_token', 'access-1');
    localStorage.setItem('refresh_token', 'refresh-1');
    const app = await loadApp();
    const ending = vi.fn<(reason: SessionEndReason) => void>();
    cleanups.push(app.onSessionEnding(ending));
    renderGate(app);
    await screen.findByRole('heading', { name: 'Protected content' });

    act(() => {
      localStorage.removeItem('auth_token');
      window.dispatchEvent(
        new StorageEvent('storage', {
          storageArea: localStorage,
          key: 'auth_token',
          oldValue: 'access-1',
          newValue: null,
        }),
      );
    });

    expect(ending).toHaveBeenCalledTimes(1);
    expect(ending).toHaveBeenCalledWith('signed-out-elsewhere');
    expect(localStorage.getItem('refresh_token')).toBeNull();
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Sign in' }, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(screen.getByText('Your session has expired. Sign in again.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Protected content' })).not.toBeInTheDocument();
  });

  it('a session ended by the HTTP client (endSession) also switches to the signed-out state', async () => {
    localStorage.setItem('auth_token', 'access-1');
    const app = await loadApp();
    renderGate(app);
    await screen.findByRole('heading', { name: 'Protected content' });

    act(() => {
      app.endSession('refresh-failed');
    });

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Sign in' }, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(screen.getByText('Your session has expired. Sign in again.')).toBeInTheDocument();
  });

  it('a token stored from another tab while signed out shows the app', async () => {
    const app = await loadApp();
    renderGate(app);
    await screen.findByRole('heading', { level: 1, name: 'Sign in' }, { timeout: 5000 });

    act(() => {
      localStorage.setItem('auth_token', 'access-from-other-tab');
      window.dispatchEvent(
        new StorageEvent('storage', {
          storageArea: localStorage,
          key: 'auth_token',
          oldValue: null,
          newValue: 'access-from-other-tab',
        }),
      );
    });

    expect(await screen.findByRole('heading', { name: 'Protected content' })).toBeInTheDocument();
  });

  // The catalog also renders every organism (group 7): with the whole suite in parallel the render
  // alone can pass the default 5 s, so this test (and only this one) gets 15 s.
  it('/_catalog opens without auth_token', async () => {
    const app = await loadApp();
    const router = createMemoryRouter(app.routes, { initialEntries: ['/_catalog'] });
    render(
      <app.Providers queryClient={app.createQueryClient()}>
        <RouterProvider router={router} />
      </app.Providers>,
    );

    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: 'Component catalog' },
        { timeout: 10_000 },
      ),
    ).toBeInTheDocument();
    // The catalog demos DevLoginForm (organisms, layouts); any "Sign in" heading must be one of
    // those demos, never the dev sign-in page in place of the catalog.
    for (const heading of screen.queryAllByRole('heading', { name: 'Sign in' })) {
      expect(heading.closest('section[id]')).not.toBeNull();
    }
  }, 15_000);
});

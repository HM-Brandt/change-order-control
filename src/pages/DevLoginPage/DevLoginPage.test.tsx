import { configure, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { tokenStore, type TokenEvent } from '@/auth';
import { Providers } from '@/app/providers';
import { routes } from '@/app/router';
import { listHandlers } from '@/test/listServer';
import { renderWithTheme } from '@/test/renderWithTheme';
import { DevLoginPage } from './DevLoginPage';
import { PRELOAD_TIMEOUT, preloadRoutePages } from '@/test/preloadPages';

const LOGIN_URL = '*/api/auth/login';
const INVALID = 'Invalid email or password.';
const UNREACHABLE =
  "Couldn't reach the sign-in service. Check that the gateway is running, then try again.";
const EXPIRED = 'Your session has expired. Sign in again.';

// Whole-app renders: with every suite running in parallel, a full expand-and-copy flow can pass
// the default 5 s per test and 1 s per findBy, so this file gets more room for both.
vi.setConfig({ testTimeout: 20_000 });
configure({ asyncUtilTimeout: 5_000 });

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
// The pages are lazy chunks of the router (12.5): load them once, so no findBy waits for the transform.
beforeAll(preloadRoutePages, PRELOAD_TIMEOUT);
afterEach(() => {
  server.resetHandlers();
  localStorage.clear();
});
afterAll(() => server.close());

const emailInput = () => screen.getByLabelText('Email');
const passwordInput = () => screen.getByLabelText('Password');
const submitButton = () => screen.getByRole('button', { name: 'Sign in' });

async function signIn(email: string, password: string) {
  const user = userEvent.setup();
  await user.type(emailInput(), email);
  await user.type(passwordInput(), password);
  await user.click(submitButton());
  return user;
}

function okLogin(bodies: unknown[] = []) {
  return http.post(LOGIN_URL, async ({ request }) => {
    bodies.push(await request.json());
    return HttpResponse.json({
      token: 'access-1',
      refreshToken: 'refresh-1',
      userId: '7f1c2a4e-0000-4000-8000-000000000001',
    });
  });
}

describe('DevLoginPage (9.1)', () => {
  it('shows the sign-in form: "Sign in" heading, Email, Password and the button', () => {
    renderWithTheme(<DevLoginPage endReason={null} />);

    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
    expect(emailInput()).toBeInTheDocument();
    expect(passwordInput()).toHaveAttribute('type', 'password');
    expect(submitButton()).toBeEnabled();
  });

  it('401 (spec "Credenciales inválidas"): shows "Invalid email or password." and stores no token', async () => {
    server.use(
      http.post(LOGIN_URL, () =>
        HttpResponse.text('Login error: Bad credentials', { status: 401 }),
      ),
    );
    renderWithTheme(<DevLoginPage endReason={null} />);

    await signIn('manager@example.com', 'wrong-password');

    expect(await screen.findByRole('alert')).toHaveTextContent(INVALID);
    // The fixed copy, not the server's text.
    expect(screen.queryByText('Login error: Bad credentials')).toBeNull();
    expect(localStorage.getItem('auth_token')).toBeNull();
    expect(localStorage.getItem('refresh_token')).toBeNull();
    expect(submitButton()).toBeEnabled();
  });

  it('200: stores auth_token and refresh_token and notifies the session', async () => {
    const bodies: unknown[] = [];
    server.use(okLogin(bodies));
    const events: TokenEvent[] = [];
    const unsubscribe = tokenStore.subscribe((event) => events.push(event));
    renderWithTheme(<DevLoginPage endReason={null} />);

    await signIn('  manager@example.com ', 'secret-1');

    await waitFor(() => expect(localStorage.getItem('auth_token')).toBe('access-1'));
    expect(localStorage.getItem('refresh_token')).toBe('refresh-1');
    expect(events).toEqual([{ type: 'changed', token: 'access-1', source: 'local' }]);
    // The email is trimmed; the password goes as typed.
    expect(bodies).toEqual([{ email: 'manager@example.com', password: 'secret-1' }]);
    expect(screen.queryByRole('alert')).toBeNull();
    unsubscribe();
  });

  it('network error: shows the "Couldn\'t reach…" message and stores no token', async () => {
    server.use(http.post(LOGIN_URL, () => HttpResponse.error()));
    renderWithTheme(<DevLoginPage endReason={null} />);

    await signIn('manager@example.com', 'secret-1');

    expect(await screen.findByRole('alert')).toHaveTextContent(UNREACHABLE);
    expect(localStorage.getItem('auth_token')).toBeNull();
    expect(localStorage.getItem('refresh_token')).toBeNull();
    expect(submitButton()).toBeEnabled();
  });

  it('5xx: shows the "Couldn\'t reach…" message and stores no token', async () => {
    server.use(http.post(LOGIN_URL, () => HttpResponse.text('Bad gateway', { status: 502 })));
    renderWithTheme(<DevLoginPage endReason={null} />);

    await signIn('manager@example.com', 'secret-1');

    expect(await screen.findByRole('alert')).toHaveTextContent(UNREACHABLE);
    expect(localStorage.getItem('auth_token')).toBeNull();
  });

  it('disables the button while signing in and clears the previous error on a new attempt', async () => {
    let attempt = 0;
    // The second attempt waits until the test releases it, so the pending state can be checked.
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.post(LOGIN_URL, async () => {
        attempt += 1;
        if (attempt > 1) await gate;
        return HttpResponse.text('Bad credentials', { status: 401 });
      }),
    );
    renderWithTheme(<DevLoginPage endReason={null} />);

    const user = await signIn('manager@example.com', 'wrong');
    expect(await screen.findByRole('alert')).toHaveTextContent(INVALID);

    await user.click(submitButton());

    await waitFor(() => expect(submitButton()).toBeDisabled());
    expect(screen.queryByText(INVALID)).toBeNull();
    release();
    expect(await screen.findByRole('alert')).toHaveTextContent(INVALID);
    await waitFor(() => expect(submitButton()).toBeEnabled());
  });

  it('with endReason shows "Your session has expired. Sign in again." as an alert', () => {
    renderWithTheme(<DevLoginPage endReason="refresh-failed" />);

    expect(screen.getByRole('alert')).toHaveTextContent(EXPIRED);
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
  });

  it('without endReason there is no expiry notice', () => {
    renderWithTheme(<DevLoginPage endReason={null} />);

    expect(screen.queryByText(EXPIRED)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  // 14.1 (spec "Cerrar sesión sin cambios"): signing out on purpose is not an expired session.
  it('with endReason "signed-out" there is no expiry notice and no alert', () => {
    renderWithTheme(<DevLoginPage endReason="signed-out" />);

    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
    expect(screen.queryByText(EXPIRED)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it.each(['refresh-failed', 'no-refresh-token', 'unauthorized', 'signed-out-elsewhere'] as const)(
    'with endReason "%s" the expiry notice is still shown',
    (endReason) => {
      renderWithTheme(<DevLoginPage endReason={endReason} />);

      expect(screen.getByRole('alert')).toHaveTextContent(EXPIRED);
    },
  );

  it('with endReason and a rejected login shows both the notice and the error', async () => {
    server.use(http.post(LOGIN_URL, () => HttpResponse.text('Bad', { status: 401 })));
    renderWithTheme(<DevLoginPage endReason="unauthorized" />);

    await signIn('manager@example.com', 'wrong');

    await screen.findByText(INVALID);
    const alerts = screen.getAllByRole('alert');
    expect(alerts.map((alert) => alert.textContent)).toEqual([
      expect.stringContaining(EXPIRED),
      expect.stringContaining(INVALID),
    ]);
  });
});

describe('DevLoginPage inside the app (spec "Login en desarrollo")', () => {
  it('without auth_token, valid credentials store both tokens and show the job list', async () => {
    server.use(okLogin(), ...listHandlers());
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const router = createMemoryRouter(routes, { initialEntries: ['/'] });
    render(
      <Providers queryClient={queryClient}>
        <RouterProvider router={router} />
      </Providers>,
    );

    // DevLoginPage is a lazy chunk: the first load can take a while on a cold transform cache.
    await screen.findByRole('heading', { level: 1, name: 'Sign in' }, { timeout: 10_000 });
    await signIn('manager@example.com', 'secret-1');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Change orders by job' }),
    ).toBeInTheDocument();
    expect(localStorage.getItem('auth_token')).toBe('access-1');
    expect(localStorage.getItem('refresh_token')).toBe('refresh-1');
    const list = await screen.findByRole('region', { name: 'Jobs with change orders' });
    expect(within(list).getByText('Riverside Warehouse')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Sign in' })).toBeNull();
    queryClient.clear();
  }, 20_000);
});

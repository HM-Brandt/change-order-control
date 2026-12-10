import { act, configure, render, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { QueryClient } from '@tanstack/react-query';
import { setupServer } from 'msw/node';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockAccessToken } from '@/mocks/fixtures/auth';
import { listHandlers } from '@/test/listServer';
import { mockMatchMedia } from '@/test/mockMatchMedia';
import { PRELOAD_TIMEOUT, preloadRoutePages } from '@/test/preloadPages';
import { Providers } from './providers';
import { routes } from './router';

// 14.3 (spec session-auth "Cerrar sesión y usuario actual"): the real routes in a memory router,
// the app's Providers and MSW with the fixtures. AppShell shows the `sub` of the access token in
// the header and signs out, asking first when the detail page holds unsaved costs.

// Whole-app renders that type a cost line: with every suite running in parallel they can pass the
// default 5 s per test and 1 s per findBy.
vi.setConfig({ testTimeout: 30_000 });
configure({ asyncUtilTimeout: 5_000 });

const EMAIL = 'boss@example.com';
const EXPIRED = 'Your session has expired. Sign in again.';
const DRAFT_KEY = 'coc:cost-draft:20';
const CONFIRM_TITLE = 'Sign out with unsaved changes?';
const CONFIRM_MESSAGE =
  'Your unsaved cost changes will be kept as a draft on this device. You can restore them after you sign in again.';
const LEAVE_TITLE = 'Leave without saving?';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
// The pages and the lazy chunks of the header (AccountMenu) and of AppShell (ConfirmDialog) are
// loaded once, so no findBy waits for the transform.
beforeAll(async () => {
  await preloadRoutePages();
  await import('@/components/molecules/UserMenu/AccountMenu');
  await import('@/components/molecules/ConfirmDialog');
}, PRELOAD_TIMEOUT);
beforeEach(() => {
  server.use(...listHandlers());
});
afterEach(() => {
  server.resetHandlers();
  localStorage.clear();
});
afterAll(() => server.close());

let restoreMatchMedia: (() => void) | undefined;
beforeEach(() => {
  restoreMatchMedia = mockMatchMedia(1280);
});
afterEach(() => {
  restoreMatchMedia?.();
  restoreMatchMedia = undefined;
});

function useViewport(width: number) {
  restoreMatchMedia?.();
  restoreMatchMedia = mockMatchMedia(width);
}

/** A session like the mock login's: a JWT whose `sub` is the mock email, plus its refresh token. */
function signInAsMockUser(token = mockAccessToken(1)): string {
  localStorage.setItem('auth_token', token);
  localStorage.setItem('refresh_token', 'mock-refresh-1');
  return token;
}

function renderApp(path = '/') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const user = userEvent.setup({ delay: null });
  render(
    <Providers queryClient={queryClient}>
      <RouterProvider router={router} />
    </Providers>,
  );
  return { router, user };
}

async function listLoaded() {
  await screen.findByRole('heading', { level: 1, name: 'Change orders by job' });
  await screen.findByRole('region', { name: 'Jobs with change orders' });
}

/** The costs of the detail finished loading (the DetailLayout remounts when they arrive). */
async function costsLoaded() {
  await waitFor(() => {
    expect(screen.getByRole('region', { name: 'Costs' })).toBeInTheDocument();
    expect(screen.queryByRole('progressbar', { name: 'Loading costs…' })).toBeNull();
  });
}

function taskEditor(taskId: number): HTMLElement {
  const editor = within(screen.getByRole('region', { name: 'Costs' }))
    .getAllByRole('region')
    .find((region) => region.dataset.taskId === String(taskId));
  if (!editor) throw new Error(`No cost editor for task ${taskId}`);
  return editor;
}

/** Adds the spec's Foreman line 1 × 6 × 117 ($702.00) to task 19 of Change Order 20, unsaved. */
async function addForemanLine(user: UserEvent) {
  await user.click(within(taskEditor(19)).getByRole('button', { name: 'Add line' }));
  const line = within(taskEditor(19)).getByRole('group', { name: 'Line 1' });
  await user.selectOptions(within(line).getByRole('combobox', { name: 'Category' }), 'FOREMAN');
  await user.type(within(line).getByRole('textbox', { name: 'Quantity' }), '1');
  await user.type(within(line).getByRole('textbox', { name: 'Hours' }), '6');
  await user.type(within(line).getByRole('textbox', { name: 'Rate' }), '117');
  await waitFor(() => expect(line).toHaveTextContent('$702.00'));
}

const banner = () => screen.getByRole('banner');
const signOutButton = () => within(banner()).getByRole('button', { name: 'Sign out' });

/** The dev sign-in page after the session ended, with no "session expired" notice. */
async function expectDevLoginWithoutNotice() {
  expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
  expect(screen.queryByText(EXPIRED)).toBeNull();
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.queryByRole('banner')).toBeNull();
}

describe('AppShell: current user (14.3)', () => {
  it('spec "Usuario visible": with the mock session the banner shows boss@example.com next to "Sign out"', async () => {
    signInAsMockUser();
    renderApp();
    await listLoaded();

    expect(within(banner()).getByRole('img', { name: 'HM Brandt Demolition' })).toBeInTheDocument();
    expect(within(banner()).getByText(EMAIL)).toBeInTheDocument();
    expect(signOutButton()).toBeInTheDocument();
  });

  it('spec "Token sin sub legible": a token that is not a JWT shows no name, and "Sign out" is still there', async () => {
    localStorage.setItem('auth_token', 'test-token');
    renderApp();
    await listLoaded();

    expect(signOutButton()).toBeInTheDocument();
    expect(banner().textContent).toBe('Sign out');
  });

  it('at 375 px the banner shows the Account menu with the email inside', async () => {
    useViewport(375);
    signInAsMockUser();
    const { user } = renderApp();
    await listLoaded();

    expect(within(banner()).queryByText(EMAIL)).toBeNull();
    await user.click(await within(banner()).findByRole('button', { name: 'Account' }));

    const menu = await screen.findByRole('menu', { name: 'Account' });
    expect(within(menu).getByText(EMAIL)).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'Sign out' })).toBeInTheDocument();
  });
});

describe('AppShell: sign out without unsaved changes (14.3)', () => {
  it('spec "Cerrar sesión sin cambios": on the list, "Sign out" removes both tokens without asking and shows the dev sign-in without notice', async () => {
    signInAsMockUser();
    const { user } = renderApp();
    await listLoaded();

    await user.click(signOutButton());

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(localStorage.getItem('auth_token')).toBeNull();
    expect(localStorage.getItem('refresh_token')).toBeNull();
    await expectDevLoginWithoutNotice();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('at 375 px, "Sign out" in the Account menu does the same', async () => {
    useViewport(375);
    signInAsMockUser();
    const { user } = renderApp();
    await listLoaded();

    await user.click(await within(banner()).findByRole('button', { name: 'Account' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Sign out' }));

    expect(localStorage.getItem('auth_token')).toBeNull();
    expect(localStorage.getItem('refresh_token')).toBeNull();
    await expectDevLoginWithoutNotice();
  });

  it('on Change Order 20 without changes, "Sign out" does not ask and leaves no draft', async () => {
    signInAsMockUser();
    const { user } = renderApp('/change-orders/20');
    await costsLoaded();

    await user.click(signOutButton());

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(localStorage.getItem('auth_token')).toBeNull();
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
    await expectDevLoginWithoutNotice();
  });

  it('signing in again after "Sign out" shows the app with the user', async () => {
    signInAsMockUser();
    const { user } = renderApp();
    await listLoaded();
    await user.click(signOutButton());
    await expectDevLoginWithoutNotice();

    // The new session of the login app (another tab or the dev form) brings the user back.
    act(() => {
      localStorage.setItem('auth_token', mockAccessToken(2));
      window.dispatchEvent(
        new StorageEvent('storage', {
          storageArea: localStorage,
          key: 'auth_token',
          newValue: localStorage.getItem('auth_token'),
        }),
      );
    });

    await listLoaded();
    expect(within(banner()).getByText(EMAIL)).toBeInTheDocument();
  });
});

describe('AppShell: sign out with unsaved costs (14.3)', () => {
  it('spec "Cerrar sesión con costos sin guardar": "Sign out" asks first with the confirmation texts', async () => {
    signInAsMockUser();
    const { user } = renderApp('/change-orders/20');
    await costsLoaded();
    await addForemanLine(user);

    await user.click(signOutButton());

    const dialog = await screen.findByRole('dialog', { name: CONFIRM_TITLE });
    expect(dialog).toHaveTextContent(CONFIRM_MESSAGE);
    expect(within(dialog).getByRole('button', { name: 'Keep editing' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
    // Nothing happened yet.
    expect(localStorage.getItem('auth_token')).not.toBeNull();
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
  });

  it('"Keep editing" keeps the session and the edits', async () => {
    const token = signInAsMockUser();
    const { user } = renderApp('/change-orders/20');
    await costsLoaded();
    await addForemanLine(user);

    await user.click(signOutButton());
    const dialog = await screen.findByRole('dialog', { name: CONFIRM_TITLE });
    await user.click(within(dialog).getByRole('button', { name: 'Keep editing' }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: CONFIRM_TITLE })).toBeNull());
    expect(localStorage.getItem('auth_token')).toBe(token);
    expect(localStorage.getItem('refresh_token')).toBe('mock-refresh-1');
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
    // Still on Change Order 20, with the unsaved line and its amount.
    expect(
      screen.getByRole('heading', { level: 1, name: 'Riverside Warehouse' }),
    ).toBeInTheDocument();
    const line = within(taskEditor(19)).getByRole('group', { name: 'Line 1' });
    expect(within(line).getByRole('textbox', { name: 'Rate' })).toHaveValue('117');
    expect(line).toHaveTextContent('$702.00');
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
    expect(within(banner()).getByText(EMAIL)).toBeInTheDocument();
  });

  it('Escape in the confirmation keeps the session too', async () => {
    signInAsMockUser();
    const { user } = renderApp('/change-orders/20');
    await costsLoaded();
    await addForemanLine(user);

    await user.click(signOutButton());
    await screen.findByRole('dialog', { name: CONFIRM_TITLE });
    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('dialog', { name: CONFIRM_TITLE })).toBeNull());
    expect(localStorage.getItem('auth_token')).not.toBeNull();
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
  });

  it('after "Keep editing", "Sign out" asks again', async () => {
    signInAsMockUser();
    const { user } = renderApp('/change-orders/20');
    await costsLoaded();
    await addForemanLine(user);

    await user.click(signOutButton());
    await user.click(
      within(await screen.findByRole('dialog', { name: CONFIRM_TITLE })).getByRole('button', {
        name: 'Keep editing',
      }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog', { name: CONFIRM_TITLE })).toBeNull());

    await user.click(signOutButton());
    expect(await screen.findByRole('dialog', { name: CONFIRM_TITLE })).toBeInTheDocument();
  });

  it('confirming "Sign out" leaves coc:cost-draft:20, removes both tokens and shows the sign-in without the "Leave without saving?" dialog', async () => {
    signInAsMockUser();
    const { user } = renderApp('/change-orders/20');
    await costsLoaded();
    await addForemanLine(user);

    await user.click(signOutButton());
    const dialog = await screen.findByRole('dialog', { name: CONFIRM_TITLE });
    await user.click(within(dialog).getByRole('button', { name: 'Sign out' }));

    const stored = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null') as {
      savedAt: string;
      values: unknown;
    } | null;
    expect(stored).not.toBeNull();
    expect(Number.isNaN(Date.parse(stored?.savedAt ?? ''))).toBe(false);
    expect(stored?.values).toEqual({
      tasks: [
        {
          taskId: 19,
          lines: [
            {
              lineId: null,
              category: 'FOREMAN',
              description: '',
              quantity: '1',
              hours: '6',
              rate: '117',
            },
          ],
        },
        { taskId: 21, lines: [] },
      ],
      adjustmentPercent: '',
      adjustmentLabel: '',
    });
    expect(localStorage.getItem('auth_token')).toBeNull();
    expect(localStorage.getItem('refresh_token')).toBeNull();

    await expectDevLoginWithoutNotice();
    expect(screen.queryByRole('dialog', { name: LEAVE_TITLE })).toBeNull();
    expect(screen.queryByRole('dialog', { name: CONFIRM_TITLE })).toBeNull();
  });

  it('after confirming "Sign out", closing the tab no longer prompts (beforeunload is off)', async () => {
    signInAsMockUser();
    const { user } = renderApp('/change-orders/20');
    await costsLoaded();
    await addForemanLine(user);

    await user.click(signOutButton());
    await user.click(
      within(await screen.findByRole('dialog', { name: CONFIRM_TITLE })).getByRole('button', {
        name: 'Sign out',
      }),
    );
    await expectDevLoginWithoutNotice();

    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });

  it('at 375 px, "Sign out" in the Account menu also asks first, and confirming keeps the draft', async () => {
    useViewport(375);
    signInAsMockUser();
    const { user } = renderApp('/change-orders/20');
    await costsLoaded();
    await addForemanLine(user);

    await user.click(await within(banner()).findByRole('button', { name: 'Account' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Sign out' }));
    const dialog = await screen.findByRole('dialog', { name: CONFIRM_TITLE });
    expect(localStorage.getItem('auth_token')).not.toBeNull();

    await user.click(within(dialog).getByRole('button', { name: 'Sign out' }));

    expect(localStorage.getItem(DRAFT_KEY)).not.toBeNull();
    expect(localStorage.getItem('auth_token')).toBeNull();
    await expectDevLoginWithoutNotice();
  });

  it('after saving, there are no unsaved changes: "Sign out" does not ask', async () => {
    signInAsMockUser();
    const { user } = renderApp('/change-orders/20');
    await costsLoaded();
    await addForemanLine(user);
    await user.click(screen.getByRole('button', { name: 'Save costs' }));
    expect(await screen.findByText('Costs saved')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('Unsaved changes')).toBeNull());

    await user.click(signOutButton());

    expect(screen.queryByRole('dialog', { name: CONFIRM_TITLE })).toBeNull();
    expect(localStorage.getItem('auth_token')).toBeNull();
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
    await expectDevLoginWithoutNotice();
  });

  it('after leaving the order with "Leave without saving", "Sign out" on the list does not ask', async () => {
    signInAsMockUser();
    const { user } = renderApp('/change-orders/20');
    await costsLoaded();
    await addForemanLine(user);

    await user.click(screen.getByRole('link', { name: 'Back to jobs' }));
    await user.click(
      within(await screen.findByRole('dialog', { name: LEAVE_TITLE })).getByRole('button', {
        name: 'Leave without saving',
      }),
    );
    await listLoaded();

    await user.click(signOutButton());

    expect(screen.queryByRole('dialog', { name: CONFIRM_TITLE })).toBeNull();
    expect(localStorage.getItem('auth_token')).toBeNull();
    await expectDevLoginWithoutNotice();
  });
});

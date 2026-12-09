import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppHeader } from '@/components/organisms';
import { mockMatchMedia } from '@/test/mockMatchMedia';
import { renderWithTheme } from '@/test/renderWithTheme';

const EMAIL = 'boss@example.com';

let restoreMatchMedia: (() => void) | undefined;

/** Simulates a viewport `width` px wide (jsdom has no matchMedia). */
function useViewport(width: number) {
  restoreMatchMedia?.();
  restoreMatchMedia = mockMatchMedia(width);
}

afterEach(() => {
  restoreMatchMedia?.();
  restoreMatchMedia = undefined;
});

describe('AppHeader (7.1, 14.2)', () => {
  it('shows the HM Brandt logo inside a banner and no heading', () => {
    useViewport(1280);
    renderWithTheme(<AppHeader />);

    const banner = screen.getByRole('banner');
    expect(within(banner).getByRole('img', { name: 'HM Brandt Demolition' })).toBeInTheDocument();
    // The logo replaces the text title; each page owns its h1.
    expect(banner).not.toHaveTextContent('Change Order Cost Control');
    expect(screen.queryByRole('heading')).toBeNull();
  });

  it('without onSignOut there is no "Sign out" nor "Account" button, even with a user name', () => {
    useViewport(1280);
    renderWithTheme(<AppHeader userName={EMAIL} />);

    expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Account' })).toBeNull();
    expect(screen.queryByText(EMAIL)).toBeNull();
  });

  it('shows the actions received by props', () => {
    useViewport(1280);
    renderWithTheme(<AppHeader actions={<span>Mock costs</span>} />);

    const banner = screen.getByRole('banner');
    expect(within(banner).getByRole('img', { name: 'HM Brandt Demolition' })).toBeInTheDocument();
    expect(within(banner).getByText('Mock costs')).toBeInTheDocument();
  });

  it('at 1280 px (spec "Usuario visible") shows the user next to "Sign out", after the actions', async () => {
    useViewport(1280);
    const onSignOut = vi.fn();
    const user = userEvent.setup();
    renderWithTheme(
      <AppHeader actions={<span>Mock costs</span>} userName={EMAIL} onSignOut={onSignOut} />,
    );

    const banner = screen.getByRole('banner');
    const name = within(banner).getByText(EMAIL);
    const signOut = within(banner).getByRole('button', { name: 'Sign out' });
    const chip = within(banner).getByText('Mock costs');
    // Order on the right side: actions, then the user, then "Sign out".
    expect(chip.compareDocumentPosition(name) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(name.compareDocumentPosition(signOut) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(banner).queryByRole('button', { name: 'Account' })).toBeNull();

    await user.click(signOut);
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  it('at 1280 px without a user name (spec "Token sin sub legible") "Sign out" is still there', () => {
    useViewport(1280);
    renderWithTheme(<AppHeader userName={null} onSignOut={vi.fn()} />);

    const banner = screen.getByRole('banner');
    expect(within(banner).getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
    expect(banner.textContent).toBe('Sign out');
  });

  it('at 375 px uses the Account menu: the name and "Sign out" are inside it', async () => {
    useViewport(375);
    const onSignOut = vi.fn();
    const user = userEvent.setup();
    renderWithTheme(<AppHeader userName={EMAIL} onSignOut={onSignOut} />);

    const banner = screen.getByRole('banner');
    const account = await within(banner).findByRole('button', { name: 'Account' });
    expect(within(banner).queryByRole('button', { name: 'Sign out' })).toBeNull();
    expect(within(banner).queryByText(EMAIL)).toBeNull();

    await user.click(account);
    const menu = await screen.findByRole('menu', { name: 'Account' });
    expect(within(menu).getByText(EMAIL)).toBeInTheDocument();
    await user.click(within(menu).getByRole('menuitem', { name: 'Sign out' }));

    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  it('at 768 px (below md) still uses the Account menu', async () => {
    useViewport(768);
    renderWithTheme(<AppHeader userName={EMAIL} onSignOut={vi.fn()} />);

    expect(await screen.findByRole('button', { name: 'Account' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull();
  });

  it('at 900 px (md) uses the inline variant', () => {
    useViewport(900);
    renderWithTheme(<AppHeader userName={EMAIL} onSignOut={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
    expect(screen.getByText(EMAIL)).toBeInTheDocument();
  });
});

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { UserMenu } from '@/components/molecules';
import { renderWithTheme } from '@/test/renderWithTheme';
import { AccountMenu } from './AccountMenu';

// 14.2 (spec session-auth "Cerrar sesión y usuario actual"): the user and "Sign out" of the header.
// `inline` from md up, `menu` below it. The `menu` variant is a lazy chunk, so its button is
// looked up with findBy.

const EMAIL = 'boss@example.com';
const LONG_EMAIL = 'dana.whitfield-montgomery.field-operations@hmbrandtdemolition.example.com';

describe('UserMenu inline (14.2)', () => {
  it('shows the user name next to "Sign out"', () => {
    renderWithTheme(<UserMenu variant="inline" userName={EMAIL} onSignOut={vi.fn()} />);

    expect(screen.getByText(EMAIL)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
  });

  it('"Sign out" calls onSignOut once', async () => {
    const onSignOut = vi.fn();
    const user = userEvent.setup();
    renderWithTheme(<UserMenu variant="inline" userName={EMAIL} onSignOut={onSignOut} />);

    await user.click(screen.getByRole('button', { name: 'Sign out' }));

    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  it('a long email is cut with an ellipsis on one line and keeps the full value in its title', () => {
    renderWithTheme(<UserMenu variant="inline" userName={LONG_EMAIL} onSignOut={vi.fn()} />);

    const name = screen.getByText(LONG_EMAIL);
    expect(name).toHaveAttribute('title', LONG_EMAIL);
    expect(name).toHaveStyle({
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
      maxWidth: '240px',
    });
  });

  it('without a name (spec "Token sin sub legible") shows only "Sign out", with no empty text', () => {
    const { container } = renderWithTheme(
      <UserMenu variant="inline" userName={null} onSignOut={vi.fn()} />,
    );

    const button = screen.getByRole('button', { name: 'Sign out' });
    expect(button).toBeInTheDocument();
    // The only text is the button's: no empty name element next to it.
    expect(container.textContent).toBe('Sign out');
    expect(container.querySelector('[title]')).toBeNull();
    expect(container.querySelectorAll('.MuiTypography-root')).toHaveLength(0);
  });

  it('does not render the Account menu button', () => {
    renderWithTheme(<UserMenu variant="inline" userName={EMAIL} onSignOut={vi.fn()} />);

    expect(screen.queryByRole('button', { name: 'Account' })).toBeNull();
  });
});

describe('UserMenu menu (14.2)', () => {
  it('shows only the "Account" button; the name and "Sign out" are inside the closed menu', async () => {
    renderWithTheme(<UserMenu variant="menu" userName={EMAIL} onSignOut={vi.fn()} />);

    expect(await screen.findByRole('button', { name: 'Account' })).toBeInTheDocument();
    expect(screen.queryByText(EMAIL)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull();
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('"Account" opens the menu with the name (disabled) and "Sign out"', async () => {
    const user = userEvent.setup();
    renderWithTheme(<UserMenu variant="menu" userName={EMAIL} onSignOut={vi.fn()} />);

    await user.click(await screen.findByRole('button', { name: 'Account' }));

    const menu = await screen.findByRole('menu', { name: 'Account' });
    const items = within(menu).getAllByRole('menuitem');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent(EMAIL);
    expect(items[0]).toHaveAttribute('aria-disabled', 'true');
    expect(items[1]).toHaveTextContent('Sign out');
  });

  it('"Sign out" calls onSignOut and closes the menu', async () => {
    const onSignOut = vi.fn();
    const user = userEvent.setup();
    renderWithTheme(<UserMenu variant="menu" userName={EMAIL} onSignOut={onSignOut} />);

    await user.click(await screen.findByRole('button', { name: 'Account' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Sign out' }));

    expect(onSignOut).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  });

  it('the name in the menu is cut with an ellipsis and keeps the full value in its title', async () => {
    const user = userEvent.setup();
    renderWithTheme(<UserMenu variant="menu" userName={LONG_EMAIL} onSignOut={vi.fn()} />);

    await user.click(await screen.findByRole('button', { name: 'Account' }));

    const name = await screen.findByText(LONG_EMAIL);
    expect(name).toHaveAttribute('title', LONG_EMAIL);
    expect(name).toHaveStyle({ textOverflow: 'ellipsis', whiteSpace: 'nowrap' });
  });

  it('without a name the menu has only "Sign out", with no empty item', async () => {
    const onSignOut = vi.fn();
    const user = userEvent.setup();
    renderWithTheme(<UserMenu variant="menu" userName={null} onSignOut={onSignOut} />);

    await user.click(await screen.findByRole('button', { name: 'Account' }));

    const menu = await screen.findByRole('menu', { name: 'Account' });
    const items = within(menu).getAllByRole('menuitem');
    expect(items).toHaveLength(1);
    expect(items[0]).toHaveTextContent(/^Sign out$/);

    await user.click(items[0]);
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  it('Escape closes the menu without signing out', async () => {
    const onSignOut = vi.fn();
    const user = userEvent.setup();
    renderWithTheme(<UserMenu variant="menu" userName={EMAIL} onSignOut={onSignOut} />);

    await user.click(await screen.findByRole('button', { name: 'Account' }));
    await screen.findByRole('menu');
    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    expect(onSignOut).not.toHaveBeenCalled();
  });
});

describe('AccountMenu (14.2, the lazy menu variant)', () => {
  it('renders the Account button synchronously when imported directly', () => {
    renderWithTheme(<AccountMenu userName={EMAIL} onSignOut={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Account' })).toBeInTheDocument();
  });

  it('"Sign out" calls onSignOut and closes the menu', async () => {
    const onSignOut = vi.fn();
    const user = userEvent.setup();
    renderWithTheme(<AccountMenu userName={EMAIL} onSignOut={onSignOut} />);

    await user.click(screen.getByRole('button', { name: 'Account' }));
    await user.click(screen.getByRole('menuitem', { name: 'Sign out' }));

    expect(onSignOut).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  });
});

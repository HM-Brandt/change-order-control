import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DevLoginForm } from '@/components/organisms/DevLoginForm';
import * as organisms from '@/components/organisms';
import { renderWithTheme } from '@/test/renderWithTheme';

const emailInput = () => screen.getByLabelText('Email');
const passwordInput = () => screen.getByLabelText('Password');
const submitButton = () => screen.getByRole('button', { name: 'Sign in' });

describe('DevLoginForm (7.1)', () => {
  it('has the title "Sign in" as a level-1 heading', () => {
    renderWithTheme(<DevLoginForm onSubmit={vi.fn()} />);

    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
  });

  it('asks for Email and Password, with a password input and the autocomplete hints', () => {
    renderWithTheme(<DevLoginForm onSubmit={vi.fn()} />);

    expect(emailInput()).toHaveAttribute('autocomplete', 'username');
    expect(passwordInput()).toHaveAttribute('type', 'password');
    expect(passwordInput()).toHaveAttribute('autocomplete', 'current-password');
  });

  it('submitting empty shows "Enter your email" and "Enter your password" with aria-invalid and does not call onSubmit', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    renderWithTheme(<DevLoginForm onSubmit={onSubmit} />);

    expect(emailInput()).not.toHaveAttribute('aria-invalid', 'true');

    await user.click(submitButton());

    expect(await screen.findByText('Enter your email')).toBeInTheDocument();
    expect(screen.getByText('Enter your password')).toBeInTheDocument();
    expect(emailInput()).toHaveAttribute('aria-invalid', 'true');
    expect(passwordInput()).toHaveAttribute('aria-invalid', 'true');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('treats fields with only spaces as empty and does not call onSubmit', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    renderWithTheme(<DevLoginForm onSubmit={onSubmit} />);

    await user.type(emailInput(), '   ');
    await user.type(passwordInput(), '  ');
    await user.click(submitButton());

    expect(await screen.findByText('Enter your email')).toBeInTheDocument();
    expect(screen.getByText('Enter your password')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('with data calls onSubmit({ email, password })', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    renderWithTheme(<DevLoginForm onSubmit={onSubmit} />);

    await user.type(emailInput(), 'manager@example.com');
    await user.type(passwordInput(), 'secret-1');
    await user.click(submitButton());

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][0]).toEqual({
      email: 'manager@example.com',
      password: 'secret-1',
    });
    expect(screen.queryByText('Enter your email')).toBeNull();
  });

  it('shows the error received by props', () => {
    renderWithTheme(<DevLoginForm onSubmit={vi.fn()} error="Invalid email or password." />);

    expect(screen.getByRole('alert')).toHaveTextContent('Invalid email or password.');
  });

  it('shows no error message without the error prop', () => {
    renderWithTheme(<DevLoginForm onSubmit={vi.fn()} />);

    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('with submitting the button is disabled and keeps its name', () => {
    renderWithTheme(<DevLoginForm onSubmit={vi.fn()} submitting />);

    expect(submitButton()).toBeDisabled();
  });

  it('is not re-exported from the organisms barrel (dev-only, imported by its own path)', () => {
    expect(organisms).not.toHaveProperty('DevLoginForm');
  });
});

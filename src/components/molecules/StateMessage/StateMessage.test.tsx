import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { StateMessage } from '@/components/molecules';
import { renderWithTheme } from '@/test/renderWithTheme';

describe('StateMessage (6.2)', () => {
  describe('error', () => {
    it('is an alert with its title and description', () => {
      renderWithTheme(
        <StateMessage
          tone="error"
          title="Couldn't load reports for this job."
          description="Check your connection and try again."
          onAction={() => {}}
        />,
      );

      const alert = screen.getByRole('alert');
      expect(alert).toHaveTextContent("Couldn't load reports for this job.");
      expect(alert).toHaveTextContent('Check your connection and try again.');
      expect(screen.queryByRole('status')).toBeNull();
    });

    it('without actionLabel the button says "Retry", and pressing it calls onAction', async () => {
      const user = userEvent.setup();
      const onAction = vi.fn();
      renderWithTheme(
        <StateMessage
          tone="error"
          title="Couldn't load reports for this job."
          onAction={onAction}
        />,
      );

      await user.click(screen.getByRole('button', { name: 'Retry' }));

      expect(onAction).toHaveBeenCalledTimes(1);
    });

    it('uses actionLabel when given', async () => {
      const user = userEvent.setup();
      const onAction = vi.fn();
      renderWithTheme(
        <StateMessage
          tone="error"
          title="Change Order not found"
          actionLabel="Back to list"
          onAction={onAction}
        />,
      );

      await user.click(screen.getByRole('button', { name: 'Back to list' }));

      expect(onAction).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
    });

    it('without onAction has no button (e.g. the dev login error)', () => {
      renderWithTheme(<StateMessage tone="error" title="Invalid username or password." />);

      expect(screen.getByRole('alert')).toHaveTextContent('Invalid username or password.');
      expect(screen.queryByRole('button')).toBeNull();
    });

    it('without description shows only the title', () => {
      renderWithTheme(<StateMessage tone="error" title="Invalid username or password." />);

      expect(screen.getByRole('alert')).toHaveTextContent(/^Invalid username or password\.$/);
    });
  });

  describe('empty', () => {
    it('is a status with its title and description', () => {
      renderWithTheme(
        <StateMessage
          tone="empty"
          title="No matching jobs"
          description="Try a job number, name or part of the address."
        />,
      );

      const status = screen.getByRole('status');
      expect(status).toHaveTextContent('No matching jobs');
      expect(status).toHaveTextContent('Try a job number, name or part of the address.');
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('with "Clear filter" calls onAction (browsing: no matches and a way to clear the filter)', async () => {
      const user = userEvent.setup();
      const onAction = vi.fn();
      renderWithTheme(
        <StateMessage
          tone="empty"
          title="No matching jobs"
          actionLabel="Clear filter"
          onAction={onAction}
        />,
      );

      await user.click(screen.getByRole('button', { name: 'Clear filter' }));

      expect(onAction).toHaveBeenCalledTimes(1);
    });

    it('without onAction has no button', () => {
      renderWithTheme(
        <StateMessage tone="empty" title="No matching jobs" actionLabel="Clear filter" />,
      );

      expect(screen.queryByRole('button')).toBeNull();
    });
  });

  it('renders a custom icon instead of the default one', () => {
    renderWithTheme(
      <StateMessage tone="empty" title="No reports" icon={<span data-testid="custom-icon" />} />,
    );

    expect(screen.getByTestId('custom-icon')).toBeInTheDocument();
  });
});

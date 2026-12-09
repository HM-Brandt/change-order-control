import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ActionAlert } from '@/components/molecules';
import { renderWithTheme } from '@/test/renderWithTheme';

describe('ActionAlert (6.2)', () => {
  it('each action calls its own callback (Discard / Restore draft)', async () => {
    const user = userEvent.setup();
    const onDiscard = vi.fn();
    const onRestore = vi.fn();
    renderWithTheme(
      <ActionAlert
        severity="warning"
        title="Unsaved draft found"
        description="Saved 11/30/2026 4:12 PM when your session ended."
        actions={[
          { label: 'Discard', onClick: onDiscard },
          { label: 'Restore draft', onClick: onRestore, primary: true },
        ]}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Restore draft' }));

    expect(onRestore).toHaveBeenCalledTimes(1);
    expect(onDiscard).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Discard' }));

    expect(onDiscard).toHaveBeenCalledTimes(1);
    expect(onRestore).toHaveBeenCalledTimes(1);
  });

  it('renders the actions in the given order', () => {
    renderWithTheme(
      <ActionAlert
        severity="warning"
        title="Unsaved draft found"
        actions={[
          { label: 'Discard', onClick: () => {} },
          { label: 'Restore draft', onClick: () => {}, primary: true },
        ]}
      />,
    );

    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Discard',
      'Restore draft',
    ]);
  });

  it('warning (draft found) is an alert with its title and description', () => {
    renderWithTheme(
      <ActionAlert
        severity="warning"
        title="Unsaved draft found"
        description="Saved 11/30/2026 4:12 PM when your session ended."
      />,
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Unsaved draft found');
    expect(alert).toHaveTextContent('Saved 11/30/2026 4:12 PM when your session ended.');
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('info (read only) is a status, not an alert', () => {
    renderWithTheme(
      <ActionAlert
        severity="info"
        title="Read only."
        description="Costs can be entered only when the change order is FINALIZED."
      />,
    );

    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Read only.');
    expect(status).toHaveTextContent(
      'Costs can be entered only when the change order is FINALIZED.',
    );
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('without actions has no buttons', () => {
    renderWithTheme(<ActionAlert severity="info" title="Read only." />);

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('with an empty action list has no buttons', () => {
    renderWithTheme(<ActionAlert severity="warning" title="Unsaved draft found" actions={[]} />);

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('accepts a node as description', () => {
    renderWithTheme(
      <ActionAlert
        severity="warning"
        title="Unsaved draft found"
        description={
          <span>
            Saved <time dateTime="2026-11-30T16:12">11/30/2026 4:12 PM</time>
          </span>
        }
      />,
    );

    expect(screen.getByText('11/30/2026 4:12 PM')).toBeInTheDocument();
  });
});

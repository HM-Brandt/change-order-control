import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmDialog, type ConfirmDialogProps } from '@/components/molecules';
import { renderWithTheme } from '@/test/renderWithTheme';

const leaveMessage =
  'You have unsaved cost changes on this change order. If you leave now they will be lost.';

function renderDialog(props: Partial<ConfirmDialogProps> = {}) {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  const result = renderWithTheme(
    <ConfirmDialog
      open
      title="Leave without saving?"
      message={leaveMessage}
      confirmLabel="Leave without saving"
      cancelLabel="Keep editing"
      onConfirm={onConfirm}
      onCancel={onCancel}
      {...props}
    />,
  );
  return { ...result, onConfirm, onCancel };
}

describe('ConfirmDialog (6.2)', () => {
  it('is a dialog named by its title and described by its message', () => {
    renderDialog();

    const dialog = screen.getByRole('dialog', { name: 'Leave without saving?' });
    expect(dialog).toHaveAccessibleDescription(leaveMessage);
    expect(screen.getByRole('button', { name: 'Keep editing' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Leave without saving' })).toBeInTheDocument();
  });

  it('with open=false renders nothing', () => {
    renderDialog({ open: false });

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByText('Leave without saving?')).toBeNull();
  });

  it('the confirm button calls onConfirm and not onCancel', async () => {
    const user = userEvent.setup();
    const { onConfirm, onCancel } = renderDialog();

    await user.click(screen.getByRole('button', { name: 'Leave without saving' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('the cancel button calls onCancel and not onConfirm', async () => {
    const user = userEvent.setup();
    const { onConfirm, onCancel } = renderDialog();

    await user.click(screen.getByRole('button', { name: 'Keep editing' }));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('Escape equals cancel: calls onCancel and not onConfirm', async () => {
    const user = userEvent.setup();
    const { onConfirm, onCancel } = renderDialog();

    await user.keyboard('{Escape}');

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('a click on the backdrop also cancels', async () => {
    const user = userEvent.setup();
    const { onConfirm, onCancel } = renderDialog();

    const backdrop = document.querySelector('.MuiBackdrop-root');
    expect(backdrop).not.toBeNull();
    await user.click(backdrop as Element);

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('cancel is the safe option and takes the initial focus', () => {
    renderDialog();

    expect(screen.getByRole('button', { name: 'Keep editing' })).toHaveFocus();
  });

  it('Enter on the initial focus cancels, never confirms', async () => {
    const user = userEvent.setup();
    const { onConfirm, onCancel } = renderDialog();

    await user.keyboard('{Enter}');

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('accepts a node as message', () => {
    renderDialog({
      message: (
        <p>
          Change Order <strong>20</strong> has unsaved costs.
        </p>
      ),
    });

    expect(screen.getByRole('dialog')).toHaveAccessibleDescription(
      'Change Order 20 has unsaved costs.',
    );
  });

  it('destructive puts the confirm button in the error color', () => {
    renderDialog({ destructive: true });

    expect(screen.getByRole('button', { name: 'Leave without saving' })).toHaveClass(
      'MuiButton-colorError',
    );
  });

  it('not destructive keeps the confirm button in the primary color', () => {
    renderDialog();

    const confirm = screen.getByRole('button', { name: 'Leave without saving' });
    expect(confirm).toHaveClass('MuiButton-colorPrimary');
    expect(confirm).not.toHaveClass('MuiButton-colorError');
  });
});

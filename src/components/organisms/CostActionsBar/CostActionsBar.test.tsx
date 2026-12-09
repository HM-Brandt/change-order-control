import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CostActionsBar, type CostActionsBarProps } from '@/components/organisms';
import { renderWithTheme } from '@/test/renderWithTheme';

function renderBar(props: Partial<CostActionsBarProps> = {}) {
  const onSave = vi.fn();
  const onDiscard = vi.fn();
  renderWithTheme(
    <CostActionsBar total="2782" dirty={false} onSave={onSave} onDiscard={onDiscard} {...props} />,
  );
  return { onSave, onDiscard };
}

const saveButton = () => screen.getByRole('button', { name: 'Save costs' });
const discardButton = () => screen.getByRole('button', { name: 'Discard changes' });

describe('CostActionsBar (7.4)', () => {
  it('shows the order total formatted as $2,782.00', () => {
    renderBar();

    expect(screen.getByText('Order total')).toBeInTheDocument();
    expect(screen.getByText('$2,782.00')).toBeInTheDocument();
  });

  it('with dirty={false}, "Save costs" and "Discard changes" are disabled and there is no save state', () => {
    renderBar({ dirty: false });

    expect(saveButton()).toBeDisabled();
    expect(discardButton()).toBeDisabled();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(screen.queryByText('Unsaved changes')).toBeNull();
  });

  it('with dirty the buttons are enabled, "Unsaved changes" shows and each button calls its callback', async () => {
    const user = userEvent.setup();
    const { onSave, onDiscard } = renderBar({ dirty: true });

    expect(saveButton()).toBeEnabled();
    expect(discardButton()).toBeEnabled();
    expect(screen.getByRole('status')).toHaveTextContent(/^Unsaved changes$/);

    await user.click(saveButton());
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onDiscard).not.toHaveBeenCalled();

    await user.click(discardButton());
    expect(onDiscard).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it('with saving shows "Saving…" and the buttons are disabled', () => {
    renderBar({ dirty: true, saving: true });

    expect(screen.getByRole('progressbar', { name: 'Saving…' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Saving…');
    expect(screen.queryByText('Unsaved changes')).toBeNull();
    expect(saveButton()).toBeDisabled();
    expect(discardButton()).toBeDisabled();
  });

  it('13.2: "Unsaved changes" is the PendingMark, looking as before: orange text at weight 600 after an 8×8 orange square, no plate', () => {
    renderBar({ dirty: true });

    // warning.main is workZone #C2410C in the theme.
    const label = screen.getByText('Unsaved changes');
    expect(label).toHaveStyle({ color: 'rgb(194, 65, 12)', fontWeight: '600' });
    const marker = label.previousElementSibling;
    expect(marker).toHaveAttribute('aria-hidden', 'true');
    expect(marker).toHaveStyle({
      width: '8px',
      height: '8px',
      backgroundColor: 'rgb(194, 65, 12)',
    });
    expect(screen.getByRole('status').querySelector('.MuiChip-root')).toBeNull();
  });

  it('the save state is a polite live region', () => {
    renderBar({ dirty: true });

    expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'polite');
  });

  it('readOnly has no buttons but still shows the total', () => {
    renderBar({ readOnly: true, dirty: true });

    expect(screen.queryAllByRole('button')).toEqual([]);
    expect(screen.getByText('$2,782.00')).toBeInTheDocument();
  });

  it('shows $0.00 for a zero total', () => {
    renderBar({ total: 0 });

    expect(screen.getByText('$0.00')).toBeInTheDocument();
  });
});

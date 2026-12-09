import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithTheme } from '@/test/renderWithTheme';
import { useCostsFeedback, type CostsFeedbackSeverity } from './useCostsFeedback';

// Unit tests of the costs snackbar (11.4): success hides itself after 3 s, an error stays until it
// is closed, so a failed save is not missed.

const messages: { label: string; message: string; severity: CostsFeedbackSeverity }[] = [
  { label: 'Saved', message: 'Costs saved', severity: 'success' },
  { label: 'Discarded', message: 'Changes discarded', severity: 'success' },
  { label: 'Restored', message: 'Draft restored. Review and save.', severity: 'success' },
  {
    label: 'Failed',
    message: "Couldn't save the costs. Your changes are kept; try again.",
    severity: 'error',
  },
];

/** One button per message, so the test shows them the way the page does. */
function Harness() {
  const { show, snackbar } = useCostsFeedback();
  return (
    <>
      {messages.map(({ label, message, severity }) => (
        <button key={label} type="button" onClick={() => show(message, severity)}>
          {label}
        </button>
      ))}
      {snackbar}
    </>
  );
}

const show = (label: string) => fireEvent.click(screen.getByRole('button', { name: label }));

afterEach(() => {
  vi.useRealTimers();
});

describe('useCostsFeedback (11.4)', () => {
  it('shows "Costs saved" and hides it after 3 s', () => {
    vi.useFakeTimers();
    renderWithTheme(<Harness />);

    show('Saved');
    expect(screen.getByText('Costs saved')).toBeInTheDocument();
    // A plain message: no "Close" button (only errors have one).
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();

    act(() => vi.advanceTimersByTime(2_900));
    expect(screen.getByText('Costs saved')).toBeInTheDocument();

    // At 3 s it closes; the exit transition is scheduled once React renders the close.
    act(() => vi.advanceTimersByTime(100));
    act(() => vi.advanceTimersByTime(1_000));
    expect(screen.queryByText('Costs saved')).toBeNull();
  });

  it('an error is an alert with "Close" that does not hide itself', () => {
    vi.useFakeTimers();
    renderWithTheme(<Harness />);

    show('Failed');
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent("Couldn't save the costs. Your changes are kept; try again.");

    act(() => vi.advanceTimersByTime(60_000));
    expect(screen.getByRole('alert')).toHaveTextContent(
      "Couldn't save the costs. Your changes are kept; try again.",
    );

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    act(() => vi.advanceTimersByTime(1_500));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('a new message replaces the previous one', () => {
    vi.useFakeTimers();
    renderWithTheme(<Harness />);

    show('Restored');
    show('Discarded');

    expect(screen.getByText('Changes discarded')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1_000));
    expect(screen.queryByText('Draft restored. Review and save.')).toBeNull();
  });
});

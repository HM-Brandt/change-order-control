import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IdField } from '@/components/molecules';
import { renderWithTheme } from '@/test/renderWithTheme';

/**
 * Replaces navigator.clipboard. It must run after `userEvent.setup()`, which attaches its own
 * clipboard stub to `navigator`.
 */
function mockClipboard(clipboard: Pick<Clipboard, 'writeText'> | undefined) {
  Object.defineProperty(navigator, 'clipboard', { value: clipboard, configurable: true });
}

afterEach(() => {
  Reflect.deleteProperty(navigator, 'clipboard');
});

/** Two IDs in a list, like two reports of the same job (Change Orders 20 and 19). */
function renderTwo() {
  renderWithTheme(
    <ul>
      <li>
        <IdField value={20} />
      </li>
      <li>
        <IdField value={19} />
      </li>
    </ul>,
  );
  const [first, second] = screen.getAllByRole('listitem');
  return { first, second };
}

describe('IdField (6.1)', () => {
  describe('revealable (list)', () => {
    it('starts hidden, with a "Show ID" button and a "Copy ID" button', () => {
      const { container } = renderWithTheme(<IdField value={20} />);

      expect(container.textContent).not.toContain('20');
      expect(screen.getByText('Hidden')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Show ID' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Copy ID' })).toBeInTheDocument();
    });

    it('"Show ID" reveals the value and the button becomes "Hide ID"; pressing it hides it again', async () => {
      const user = userEvent.setup();
      const { container } = renderWithTheme(<IdField value={20} />);

      await user.click(screen.getByRole('button', { name: 'Show ID' }));

      expect(container).toHaveTextContent('20');
      expect(screen.queryByText('Hidden')).toBeNull();
      const hide = screen.getByRole('button', { name: 'Hide ID' });
      expect(screen.queryByRole('button', { name: 'Show ID' })).toBeNull();

      await user.click(hide);

      expect(container.textContent).not.toContain('20');
      expect(screen.getByRole('button', { name: 'Show ID' })).toBeInTheDocument();
    });

    it('with two IdFields, showing one does not reveal the other (its value is not in the DOM)', async () => {
      const user = userEvent.setup();
      const { first, second } = renderTwo();

      await user.click(within(first).getByRole('button', { name: 'Show ID' }));

      expect(first).toHaveTextContent('20');
      expect(within(first).getByRole('button', { name: 'Hide ID' })).toBeInTheDocument();
      expect(second.textContent).not.toContain('19');
      expect(within(second).getByText('Hidden')).toBeInTheDocument();
      expect(within(second).getByRole('button', { name: 'Show ID' })).toBeInTheDocument();
    });

    it('showing the second one leaves the first one hidden', async () => {
      const user = userEvent.setup();
      const { first, second } = renderTwo();

      await user.click(within(second).getByRole('button', { name: 'Show ID' }));

      expect(second).toHaveTextContent('19');
      expect(first.textContent).not.toContain('20');
    });
  });

  describe('not revealable (detail)', () => {
    it('shows the value with no show/hide button, and keeps the copy button', () => {
      const { container } = renderWithTheme(<IdField value={20} revealable={false} />);

      expect(container).toHaveTextContent(/^20$/);
      expect(screen.queryByText('Hidden')).toBeNull();
      expect(screen.queryByRole('button', { name: 'Show ID' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Hide ID' })).toBeNull();
      expect(screen.getByRole('button', { name: 'Copy ID' })).toBeInTheDocument();
    });
  });

  describe('copy', () => {
    it('writes the ID ("20") to the clipboard and then calls onCopied', async () => {
      const user = userEvent.setup();
      const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
      mockClipboard({ writeText });
      const onCopied = vi.fn();
      const onCopyError = vi.fn();
      renderWithTheme(<IdField value={20} onCopied={onCopied} onCopyError={onCopyError} />);

      await user.click(screen.getByRole('button', { name: 'Copy ID' }));

      await waitFor(() => expect(onCopied).toHaveBeenCalledTimes(1));
      expect(writeText).toHaveBeenCalledTimes(1);
      expect(writeText).toHaveBeenCalledWith('20');
      expect(writeText.mock.invocationCallOrder[0]).toBeLessThan(
        onCopied.mock.invocationCallOrder[0],
      );
      expect(onCopyError).not.toHaveBeenCalled();
    });

    it('waits for writeText to resolve before calling onCopied', async () => {
      const user = userEvent.setup();
      let resolveWrite: () => void = () => {};
      const writeText = vi.fn<(text: string) => Promise<void>>(
        () =>
          new Promise<void>((resolve) => {
            resolveWrite = resolve;
          }),
      );
      mockClipboard({ writeText });
      const onCopied = vi.fn();
      renderWithTheme(<IdField value={20} onCopied={onCopied} />);

      await user.click(screen.getByRole('button', { name: 'Copy ID' }));

      expect(writeText).toHaveBeenCalledWith('20');
      expect(onCopied).not.toHaveBeenCalled();

      resolveWrite();

      await waitFor(() => expect(onCopied).toHaveBeenCalledTimes(1));
    });

    it('copies the real ID while it is hidden, without revealing it', async () => {
      const user = userEvent.setup();
      const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
      mockClipboard({ writeText });
      const onCopied = vi.fn();
      const { container } = renderWithTheme(<IdField value={20} onCopied={onCopied} />);

      await user.click(screen.getByRole('button', { name: 'Copy ID' }));

      await waitFor(() => expect(onCopied).toHaveBeenCalledTimes(1));
      expect(writeText).toHaveBeenCalledWith('20');
      expect(container.textContent).not.toContain('20');
    });

    it('copies a string ID as is', async () => {
      const user = userEvent.setup();
      const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
      mockClipboard({ writeText });
      renderWithTheme(<IdField value="CO-0020" revealable={false} />);

      await user.click(screen.getByRole('button', { name: 'Copy ID' }));

      await waitFor(() => expect(writeText).toHaveBeenCalledWith('CO-0020'));
    });

    it('when writeText fails, calls onCopyError with the error and not onCopied', async () => {
      const user = userEvent.setup();
      const failure = new DOMException('Write permission denied.', 'NotAllowedError');
      const writeText = vi.fn<(text: string) => Promise<void>>().mockRejectedValue(failure);
      mockClipboard({ writeText });
      const onCopied = vi.fn();
      const onCopyError = vi.fn<(error: unknown) => void>();
      renderWithTheme(<IdField value={20} onCopied={onCopied} onCopyError={onCopyError} />);

      await user.click(screen.getByRole('button', { name: 'Copy ID' }));

      await waitFor(() => expect(onCopyError).toHaveBeenCalledTimes(1));
      expect(onCopyError).toHaveBeenCalledWith(failure);
      expect(writeText).toHaveBeenCalledWith('20');
      expect(onCopied).not.toHaveBeenCalled();
    });

    it('without navigator.clipboard, calls onCopyError and not onCopied', async () => {
      const user = userEvent.setup();
      mockClipboard(undefined);
      const onCopied = vi.fn();
      const onCopyError = vi.fn<(error: unknown) => void>();
      renderWithTheme(<IdField value={20} onCopied={onCopied} onCopyError={onCopyError} />);

      await user.click(screen.getByRole('button', { name: 'Copy ID' }));

      await waitFor(() => expect(onCopyError).toHaveBeenCalledTimes(1));
      expect(onCopyError.mock.calls[0][0]).toBeInstanceOf(Error);
      expect(onCopied).not.toHaveBeenCalled();
    });

    it('a failed copy without onCopyError does not throw', async () => {
      const user = userEvent.setup();
      const writeText = vi
        .fn<(text: string) => Promise<void>>()
        .mockRejectedValue(new Error('denied'));
      mockClipboard({ writeText });
      const onCopied = vi.fn();
      renderWithTheme(<IdField value={20} onCopied={onCopied} />);

      await user.click(screen.getByRole('button', { name: 'Copy ID' }));

      await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
      expect(onCopied).not.toHaveBeenCalled();
    });
  });
});

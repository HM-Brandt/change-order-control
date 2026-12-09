import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import { screen } from '@testing-library/react';
import userEvent, { PointerEventsCheckLevel } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { IconActionButton } from '@/components/atoms';
import { renderWithTheme } from '@/test/renderWithTheme';

const copyIcon = <ContentCopyOutlined fontSize="small" />;

describe('IconActionButton (5.3)', () => {
  it('is found by role and name ("Copy ID") and calls onClick', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    renderWithTheme(<IconActionButton label="Copy ID" icon={copyIcon} onClick={onClick} />);

    await user.click(screen.getByRole('button', { name: 'Copy ID' }));

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('is type="button" by default so it never submits a form', () => {
    renderWithTheme(<IconActionButton label="Copy ID" icon={copyIcon} />);

    expect(screen.getByRole('button', { name: 'Copy ID' })).toHaveAttribute('type', 'button');
  });

  it('accepts type="submit"', () => {
    renderWithTheme(<IconActionButton label="Save" icon={copyIcon} type="submit" />);

    expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('type', 'submit');
  });

  it('shows the label as a tooltip on hover', async () => {
    const user = userEvent.setup();
    renderWithTheme(<IconActionButton label="Copy ID" icon={copyIcon} />);

    await user.hover(screen.getByRole('button', { name: 'Copy ID' }));

    expect(await screen.findByRole('tooltip')).toHaveTextContent('Copy ID');
  });

  it('when disabled is still found by name, is disabled and does not call onClick', async () => {
    // MUI gives a disabled button `pointer-events: none`; skip user-event's check to really click.
    const user = userEvent.setup({ pointerEventsCheck: PointerEventsCheckLevel.Never });
    const onClick = vi.fn();
    renderWithTheme(
      <IconActionButton label="Copy ID" icon={copyIcon} onClick={onClick} disabled />,
    );

    const button = screen.getByRole('button', { name: 'Copy ID' });
    expect(button).toBeDisabled();
    expect(button.parentElement?.tagName).toBe('SPAN');
    await user.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('applies the error color for destructive actions', () => {
    renderWithTheme(<IconActionButton label="Delete line" icon={copyIcon} color="error" />);

    expect(screen.getByRole('button', { name: 'Delete line' })).toHaveClass(
      'MuiIconButton-colorError',
    );
  });

  it('requires label at compile time (checked by `pnpm exec tsc -b`)', () => {
    // Without `label` tsc reports "Property 'label' is missing"; if it ever became optional, this
    // directive would be unused and tsc would fail with "Unused '@ts-expect-error' directive".
    // @ts-expect-error label is required
    const withoutLabel = <IconActionButton icon={copyIcon} />;
    const withLabel = <IconActionButton label="Copy ID" icon={copyIcon} />;

    expect(withoutLabel.props).not.toHaveProperty('label');
    expect(withLabel.props).toHaveProperty('label', 'Copy ID');
  });
});

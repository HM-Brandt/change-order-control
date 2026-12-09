import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StatusChip } from '@/components/atoms';
import { renderWithTheme } from '@/test/renderWithTheme';

// Theme tokens (src/app/theme.ts): success.light = guideGreenTint, success.dark = guideGreenDark,
// background.default = roadBase, text.secondary = asphaltMuted.
const GREEN_TINT = 'rgb(227, 241, 234)';
const GREEN_DARK = 'rgb(0, 90, 59)';
const ROAD_BASE = 'rgb(243, 244, 242)';
const ASPHALT_MUTED = 'rgb(85, 94, 102)';

function chipFor(status: string) {
  const { container } = renderWithTheme(<StatusChip status={status} />);
  const chip = container.querySelector<HTMLElement>(`[data-status="${status}"]`);
  if (!chip) throw new Error(`No chip with data-status="${status}"`);
  return chip;
}

describe('StatusChip (5.1)', () => {
  it.each([
    ['FINALIZED', 'Finalized'],
    ['DRAFT', 'Draft'],
    ['APPROVED', 'Approved'],
    ['IN_PROGRESS', 'In progress'],
  ])('shows %s as "%s", not in all caps', (status, label) => {
    const chip = chipFor(status);

    expect(chip).toHaveTextContent(new RegExp(`^${label}$`));
    expect(screen.queryByText(status)).toBeNull();
  });

  it('exposes the raw status in data-status', () => {
    const chip = chipFor('FINALIZED');

    expect(chip).toHaveAttribute('data-status', 'FINALIZED');
  });

  it('FINALIZED is a filled green chip', () => {
    const chip = chipFor('FINALIZED');

    expect(chip).toHaveClass('MuiChip-filled');
    expect(chip).not.toHaveClass('MuiChip-outlined');
    expect(chip).toHaveStyle({ backgroundColor: GREEN_TINT, color: GREEN_DARK });
  });

  it('DRAFT is a neutral outlined chip', () => {
    const chip = chipFor('DRAFT');

    expect(chip).toHaveClass('MuiChip-outlined');
    expect(chip).toHaveStyle({ backgroundColor: ROAD_BASE, color: ASPHALT_MUTED });
  });

  it('an unknown status looks like DRAFT (neutral, never green)', () => {
    const chip = chipFor('APPROVED');

    expect(chip).toHaveClass('MuiChip-outlined');
    expect(chip).toHaveStyle({ backgroundColor: ROAD_BASE, color: ASPHALT_MUTED });
  });

  it('FINALIZED and DRAFT get different colors', () => {
    const finalized = getComputedStyle(chipFor('FINALIZED'));
    const draft = getComputedStyle(chipFor('DRAFT'));

    expect(finalized.backgroundColor).not.toBe(draft.backgroundColor);
    expect(finalized.color).not.toBe(draft.color);
  });

  it('is small by default and accepts medium', () => {
    expect(chipFor('DRAFT')).toHaveClass('MuiChip-sizeSmall');

    const { container } = renderWithTheme(<StatusChip status="FINALIZED" size="medium" />);
    expect(container.querySelector('[data-status="FINALIZED"]')).toHaveClass('MuiChip-sizeMedium');
  });

  it('does not treat Object.prototype keys as known statuses', () => {
    const chip = chipFor('constructor');

    expect(chip).toHaveTextContent(/^Constructor$/);
  });
});

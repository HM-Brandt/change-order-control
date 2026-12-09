import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DateText } from '@/components/atoms';
import { renderWithTheme } from '@/test/renderWithTheme';

// Vitest runs with TZ=America/Los_Angeles (vite.config.ts), so a day shift would show up here.
describe('DateText (5.1, D13)', () => {
  it('runs west of UTC, where a date-only value would shift a day if parsed as local time', () => {
    expect(new Date(2026, 5, 4).getTimezoneOffset()).toBeGreaterThan(0);
  });

  it('shows 2026-06-04 as 06/04/2026 inside <time dateTime="2026-06-04">', () => {
    const { container } = renderWithTheme(<DateText value="2026-06-04" />);

    const time = container.querySelector('time');
    expect(time).not.toBeNull();
    expect(time).toHaveTextContent(/^06\/04\/2026$/);
    expect(time).toHaveAttribute('datetime', '2026-06-04');
    expect(screen.getByText('06/04/2026')).toBe(time);
  });

  it('keeps the calendar date of a createdAt value with a late time (2026-06-04T23:30:00)', () => {
    const { container } = renderWithTheme(<DateText value="2026-06-04T23:30:00" />);

    const time = container.querySelector('time');
    expect(time).toHaveTextContent(/^06\/04\/2026$/);
    expect(time).toHaveAttribute('datetime', '2026-06-04');
  });

  it('does not roll 2026-01-01 back to the previous year', () => {
    const { container } = renderWithTheme(<DateText value="2026-01-01" />);

    expect(container.querySelector('time')).toHaveTextContent(/^01\/01\/2026$/);
  });

  it.each([
    ['null', null],
    ['undefined', undefined],
    ['an empty string', ''],
    ['an impossible date (2026-02-30)', '2026-02-30'],
    ['a non-date string', 'bad'],
  ])('shows an em dash without <time> for %s, never "null"', (_label, value) => {
    const { container } = renderWithTheme(<DateText value={value} />);

    expect(container).toHaveTextContent(/^—$/);
    expect(container.querySelector('time')).toBeNull();
    expect(container.textContent).not.toMatch(/null|undefined|Invalid/i);
  });
});

describe('DateText withTime (7.1, D13)', () => {
  it('shows 2026-05-21T16:42:47 as 05/21/2026 4:42 PM inside <time>', () => {
    const { container } = renderWithTheme(<DateText value="2026-05-21T16:42:47" withTime />);

    const time = container.querySelector('time');
    expect(time).not.toBeNull();
    expect(time).toHaveTextContent(/^05\/21\/2026 4:42 PM$/);
    expect(time).toHaveAttribute('datetime', '2026-05-21T16:42:47');
  });

  it('without withTime keeps showing only the date of the same value', () => {
    const { container } = renderWithTheme(<DateText value="2026-05-21T16:42:47" />);

    expect(container.querySelector('time')).toHaveTextContent(/^05\/21\/2026$/);
  });

  it.each([
    ['a date without time', '2026-05-21'],
    ['null', null],
    ['an empty string', ''],
  ])('shows an em dash without <time> for %s', (_label, value) => {
    const { container } = renderWithTheme(<DateText value={value} withTime />);

    expect(container).toHaveTextContent(/^—$/);
    expect(container.querySelector('time')).toBeNull();
  });
});

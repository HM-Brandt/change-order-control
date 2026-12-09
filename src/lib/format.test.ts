import { describe, expect, it } from 'vitest';
import { formatCurrency, formatDate, formatDateTime, toSentenceCase } from './format';

describe('test environment', () => {
  it('runs in a zone west of UTC (America/Los_Angeles) so date shifts would show up', () => {
    // June 2026 is PDT: UTC-7 → offset of 420 minutes.
    expect(new Date(2026, 5, 4).getTimezoneOffset()).toBe(420);
  });
});

describe('formatDate', () => {
  it('formats 2026-06-04 as 06/04/2026 without shifting a day in Los Angeles', () => {
    expect(formatDate('2026-06-04')).toBe('06/04/2026');
  });

  it('does not roll 2026-01-01 back to the previous year', () => {
    expect(formatDate('2026-01-01')).toBe('01/01/2026');
  });

  it('keeps the same calendar date when the value has a time', () => {
    expect(formatDate('2026-06-04T23:30:00')).toBe('06/04/2026');
  });

  it.each([
    ['null', null],
    ['undefined', undefined],
    ['an empty string', ''],
    ['a non-date string', 'bad'],
    ['an impossible date (2026-02-30)', '2026-02-30'],
  ])('returns an empty string for %s', (_label, value) => {
    expect(formatDate(value)).toBe('');
  });
});

describe('formatDateTime (7.1, D13)', () => {
  it('formats the createdAt of Change Order 20 (2026-05-21T16:42:47) as 05/21/2026 4:42 PM', () => {
    expect(formatDateTime('2026-05-21T16:42:47')).toBe('05/21/2026 4:42 PM');
  });

  it('does not shift the time or the day in Los Angeles (2026-06-04T23:30:00 → 06/04/2026 11:30 PM)', () => {
    expect(formatDateTime('2026-06-04T23:30:00')).toBe('06/04/2026 11:30 PM');
  });

  it.each([
    ['midnight', '2026-01-01T00:05:00', '01/01/2026 12:05 AM'],
    ['noon', '2026-05-19T12:00:00', '05/19/2026 12:00 PM'],
    ['a morning time', '2026-05-19T09:07:00', '05/19/2026 9:07 AM'],
  ])('formats %s with a plain space before AM/PM', (_label, value, expected) => {
    expect(formatDateTime(value)).toBe(expected);
  });

  it.each([
    ['a date without time', '2026-05-21'],
    ['null', null],
    ['undefined', undefined],
    ['an empty string', ''],
    ['a non-date string', 'bad'],
    ['an impossible date (2026-02-30T10:00:00)', '2026-02-30T10:00:00'],
    ['an impossible time (2026-05-21T25:00:00)', '2026-05-21T25:00:00'],
  ])('returns an empty string for %s', (_label, value) => {
    expect(formatDateTime(value)).toBe('');
  });
});

describe('formatCurrency', () => {
  it.each([
    ['2782', '$2,782.00'],
    ['0', '$0.00'],
    ['1234567.5', '$1,234,567.50'],
    ['149.99', '$149.99'],
    ['702', '$702.00'],
    ['1020.00', '$1,020.00'],
  ])('formats %s as %s', (value, expected) => {
    expect(formatCurrency(value)).toBe(expected);
  });
});

describe('toSentenceCase', () => {
  it.each([
    ['FOREMAN', 'Foreman'],
    ['IN_PROGRESS', 'In progress'],
    ['APPROVED', 'Approved'],
    ['FINALIZED', 'Finalized'],
    ['PENDING_CLIENT_REVIEW', 'Pending client review'],
    ['draft', 'Draft'],
    ['A', 'A'],
    ['', ''],
  ])('turns %j into %j', (value, expected) => {
    expect(toSentenceCase(value)).toBe(expected);
  });
});

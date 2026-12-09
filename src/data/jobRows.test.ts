import { describe, expect, it } from 'vitest';
import { employees, terminatedEmployee } from '@/mocks/fixtures/employees';
import { jobs } from '@/mocks/fixtures/jobs';
import type { ChangeOrderJobSummary, Employee, Job } from '@/types';
import {
  buildJobRows,
  employeeName,
  filterJobRows,
  indexBy,
  matchesJobQuery,
  normalizeSearch,
  type JobRow,
} from './jobRows';

const jobsById = indexBy(jobs, (job) => job.jobsId);
const employeesById = indexBy(employees, (employee) => employee.employeesId);

function job(overrides: Partial<Job> & Pick<Job, 'jobsId'>): Job {
  return { ...jobs[0], ...overrides };
}

function summaryOf(...jobIds: number[]): ChangeOrderJobSummary[] {
  return jobIds.map((jobId) => ({ jobId, total: 1, uncostedFinalized: 0 }));
}

describe('indexBy', () => {
  it('builds a Map by the given numeric key', () => {
    expect([...jobsById.keys()]).toEqual([1, 7, 12]);
    expect(jobsById.get(7)?.number).toBe('2408');
  });
});

describe('buildJobRows (4.2, spec "Lista de jobs con Change Orders")', () => {
  it('one row per job of the summary, with its counts', () => {
    const rows = buildJobRows([{ jobId: 7, total: 18, uncostedFinalized: 15 }], jobsById);

    expect(rows).toEqual([{ jobId: 7, job: jobsById.get(7), total: 18, uncostedFinalized: 15 }]);
  });

  it('a job that does not exist in the gateway gives a row with job: null, placed last', () => {
    const rows = buildJobRows(
      [
        { jobId: 8, total: 1, uncostedFinalized: 0 },
        { jobId: 7, total: 18, uncostedFinalized: 15 },
        { jobId: 1, total: 2, uncostedFinalized: 1 },
      ],
      jobsById,
    );

    // 2408 (job 7) before 2402 (job 1): descending by number (15.1); the unknown job 8 last.
    expect(rows.map((row) => row.jobId)).toEqual([7, 1, 8]);
    expect(rows[2]).toEqual({ jobId: 8, job: null, total: 1, uncostedFinalized: 0 });
  });

  it('several unknown jobs go last, ordered by jobId', () => {
    const rows = buildJobRows(summaryOf(40, 7, 8, 30), jobsById);

    expect(rows.map((row) => [row.jobId, row.job?.number ?? null])).toEqual([
      [7, '2408'],
      [8, null],
      [30, null],
      [40, null],
    ]);
  });

  it('a job without change orders does not appear (job 12 is in the gateway but not in the summary)', () => {
    const rows = buildJobRows(summaryOf(1, 7), jobsById);

    expect(rows.map((row) => row.jobId)).toEqual([7, 1]);
    expect(rows.some((row) => row.jobId === 12)).toBe(false);
  });

  it('15.1: orders by job number descending and numerically: 2410, 2402, then 999', () => {
    const byId = indexBy(
      [
        job({ jobsId: 101, number: '2410' }),
        job({ jobsId: 102, number: '2402' }),
        job({ jobsId: 103, number: '999' }),
      ],
      (item) => item.jobsId,
    );

    const rows = buildJobRows(summaryOf(101, 102, 103), byId);

    expect(rows.map((row) => row.job?.number)).toEqual(['2410', '2402', '999']);
  });

  it('15.1, spec "Orden de la lista": jobs 2402, 2415 and 2408 are listed as 2415, 2408, 2402', () => {
    const rows = buildJobRows(summaryOf(1, 12, 7), jobsById);

    expect(rows.map((row) => row.job?.number)).toEqual(['2415', '2408', '2402']);
  });

  it('15.1: unknown jobs go after every known job, ordered by jobId ascending', () => {
    const rows = buildJobRows(summaryOf(40, 1, 8, 12, 30, 7), jobsById);

    expect(rows.map((row) => [row.jobId, row.job?.number ?? null])).toEqual([
      [12, '2415'],
      [7, '2408'],
      [1, '2402'],
      [8, null],
      [30, null],
      [40, null],
    ]);
  });

  it('15.1: two jobs with the same number are ordered by jobId ascending', () => {
    const byId = indexBy(
      [
        job({ jobsId: 205, number: '2410' }),
        job({ jobsId: 201, number: '2410' }),
        job({ jobsId: 203, number: '2420' }),
        job({ jobsId: 202, number: '2402' }),
      ],
      (item) => item.jobsId,
    );

    const rows = buildJobRows(summaryOf(205, 202, 201, 203), byId);

    expect(rows.map((row) => [row.jobId, row.job?.number])).toEqual([
      [203, '2420'],
      [201, '2410'],
      [205, '2410'],
      [202, '2402'],
    ]);
  });

  it('an empty summary gives no rows', () => {
    expect(buildJobRows([], jobsById)).toEqual([]);
  });
});

describe('employeeName (4.2, spec "Nombre del gerente")', () => {
  it('first and last name of an active employee', () => {
    expect(employeeName(employeesById, 15)).toBe('Glen Harper');
  });

  it('a Terminated employee is still named ("Gerente dado de baja")', () => {
    expect(terminatedEmployee.status).toBe('Terminated');
    expect(employeeName(employeesById, 41)).toBe('Indy Vaughn');
  });

  it('a missing employee shows "Employee #99" ("Empleado inexistente")', () => {
    expect(employeeName(employeesById, 99)).toBe('Employee #99');
  });

  it('leaves out an empty name part', () => {
    const byId = new Map<number, Employee>([
      [50, { ...employees[0], employeesId: 50, firstName: 'Chris', lastName: '  ' }],
    ]);

    expect(employeeName(byId, 50)).toBe('Chris');
  });

  it('falls back to "Employee #<id>" when both name parts are empty', () => {
    const byId = new Map<number, Employee>([
      [51, { ...employees[0], employeesId: 51, firstName: '', lastName: '' }],
    ]);

    expect(employeeName(byId, 51)).toBe('Employee #51');
  });
});

describe('normalizeSearch', () => {
  it('lower case, no accents, trimmed', () => {
    expect(normalizeSearch('  Café ')).toBe('cafe');
    expect(normalizeSearch('ÁÉÍÓÚ Ñandú')).toBe('aeiou nandu');
  });

  it('null and undefined give an empty string', () => {
    expect(normalizeSearch(null)).toBe('');
    expect(normalizeSearch(undefined)).toBe('');
  });
});

describe('job search (4.2, spec "Filtro de jobs")', () => {
  const cafe = job({
    jobsId: 20,
    number: '2420',
    name: 'Café Central',
    address: 'Calle Peñón 5, San José',
  });
  const rows: JobRow[] = buildJobRows(
    summaryOf(1, 7, 12, 20, 8),
    new Map([...jobsById, [20, cafe]]),
  );
  const numbersOf = (filtered: JobRow[]) => filtered.map((row) => row.job?.number ?? null);

  it('"2408" leaves only job 2408 ("Búsqueda por número")', () => {
    expect(numbersOf(filterJobRows(rows, '2408'))).toEqual(['2408']);
  });

  it('matches by name, case-insensitive', () => {
    expect(numbersOf(filterJobRows(rows, 'RIVERSIDE'))).toEqual(['2408']);
  });

  it('matches by address', () => {
    expect(numbersOf(filterJobRows(rows, 'river rd'))).toEqual(['2408']);
  });

  it('ignores accents and case: "CAFE" matches "Café"', () => {
    expect(numbersOf(filterJobRows(rows, 'CAFE'))).toEqual(['2420']);
  });

  it('an accented query matches the plain text too: "penon" and "PEÑÓN" match "Peñón"', () => {
    expect(numbersOf(filterJobRows(rows, 'penon'))).toEqual(['2420']);
    expect(numbersOf(filterJobRows(rows, 'PEÑÓN'))).toEqual(['2420']);
  });

  it('a job with a null address does not break the search and still matches by name', () => {
    const oakPlaza = rows.find((row) => row.jobId === 12)!;
    expect(oakPlaza.job?.address).toBeNull();

    expect(() => filterJobRows(rows, 'springfield')).not.toThrow();
    expect(matchesJobQuery(oakPlaza, 'springfield')).toBe(false);
    expect(matchesJobQuery(oakPlaza, 'oak plaza')).toBe(true);
  });

  it('an empty or blank query returns every row, including unknown jobs', () => {
    expect(filterJobRows(rows, '')).toEqual(rows);
    expect(filterJobRows(rows, '   ')).toEqual(rows);
  });

  it('an unknown job only matches an empty query', () => {
    const unknown = rows.find((row) => row.job === null)!;

    expect(matchesJobQuery(unknown, '')).toBe(true);
    expect(matchesJobQuery(unknown, '8')).toBe(false);
    expect(matchesJobQuery(unknown, 'unknown')).toBe(false);
  });

  it('no match gives an empty list ("Búsqueda sin resultados")', () => {
    expect(filterJobRows(rows, 'zzz-no-match')).toEqual([]);
  });

  it('keeps the rows in their original (descending) order', () => {
    expect(numbersOf(rows)).toEqual(['2420', '2415', '2408', '2402', null]);
    expect(numbersOf(filterJobRows(rows, '24'))).toEqual(['2420', '2415', '2408', '2402']);
  });
});

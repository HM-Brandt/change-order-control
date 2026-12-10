import { describe, expect, it } from 'vitest';
import { job2408, jobs } from '@/mocks/fixtures/jobs';
import type { Job } from '@/types';
import { MAX_PDF_BATCH, toPdfReportItem } from './pdfReportItem';

// 16.1 (D16): the job and manager data the PDF endpoints receive. Job 7 (#2408, "Riverside
// Warehouse") and Glen Harper are the data of Change Order 20.

const jobWith = (overrides: Partial<Job>): Job => ({ ...job2408, ...overrides });

describe('toPdfReportItem (16.1, D16)', () => {
  it('known job and manager: sends the job number, the job name and the manager name', () => {
    expect(
      toPdfReportItem({
        changeOrderId: 20,
        job: job2408,
        managerName: 'Glen Harper',
        managerUnknown: false,
      }),
    ).toEqual({
      changeOrderId: 20,
      jobNumber: '2408',
      jobName: 'Riverside Warehouse',
      employeeName: 'Glen Harper',
    });
  });

  it('spec "Job o gerente desconocidos": job null sends neither jobNumber nor jobName (never "Unknown job")', () => {
    const item = toPdfReportItem({
      changeOrderId: 7,
      job: null,
      managerName: 'Harley Stone',
      managerUnknown: false,
    });

    expect(item).toEqual({ changeOrderId: 7, employeeName: 'Harley Stone' });
    expect(item).not.toHaveProperty('jobNumber');
    expect(item).not.toHaveProperty('jobName');
  });

  it('spec "Job o gerente desconocidos": managerUnknown leaves out the "Employee #57" fallback', () => {
    const item = toPdfReportItem({
      changeOrderId: 20,
      job: job2408,
      managerName: 'Employee #57',
      managerUnknown: true,
    });

    expect(item).toEqual({ changeOrderId: 20, jobNumber: '2408', jobName: 'Riverside Warehouse' });
    expect(item).not.toHaveProperty('employeeName');
  });

  it('unknown job and unknown manager: only the changeOrderId', () => {
    expect(
      toPdfReportItem({
        changeOrderId: 7,
        job: null,
        managerName: 'Employee #99',
        managerUnknown: true,
      }),
    ).toEqual({ changeOrderId: 7 });
  });

  it('trims the job number, the job name and the manager name', () => {
    expect(
      toPdfReportItem({
        changeOrderId: 20,
        job: jobWith({ number: '  2408 ', name: '\tRiverside Warehouse  ' }),
        managerName: '  Glen Harper\n',
        managerUnknown: false,
      }),
    ).toEqual({
      changeOrderId: 20,
      jobNumber: '2408',
      jobName: 'Riverside Warehouse',
      employeeName: 'Glen Harper',
    });
  });

  it('leaves out empty and blank values (no empty keys)', () => {
    const item = toPdfReportItem({
      changeOrderId: 20,
      job: jobWith({ number: '', name: '   ' }),
      managerName: '  ',
      managerUnknown: false,
    });

    expect(item).toEqual({ changeOrderId: 20 });
    expect(Object.keys(item)).toEqual(['changeOrderId']);
  });

  it('leaves out a null job number or name of the catalog', () => {
    expect(
      toPdfReportItem({
        changeOrderId: 20,
        job: jobWith({ number: null }),
        managerName: 'Glen Harper',
        managerUnknown: false,
      }),
    ).toEqual({ changeOrderId: 20, jobName: 'Riverside Warehouse', employeeName: 'Glen Harper' });

    const item = toPdfReportItem({
      changeOrderId: 20,
      job: jobWith({ name: null }),
      managerName: 'Glen Harper',
      managerUnknown: false,
    });

    expect(item).toEqual({ changeOrderId: 20, jobNumber: '2408', employeeName: 'Glen Harper' });
  });

  it('truncates the job number to 50, the job name to 150 and the manager name to 150 characters', () => {
    const number = 'N'.repeat(60);
    const name = 'J'.repeat(200);
    const manager = 'M'.repeat(151);

    const item = toPdfReportItem({
      changeOrderId: 20,
      job: jobWith({ number, name }),
      managerName: manager,
      managerUnknown: false,
    });

    expect(item.jobNumber).toBe('N'.repeat(50));
    expect(item.jobName).toBe('J'.repeat(150));
    expect(item.employeeName).toBe('M'.repeat(150));
  });

  it('values exactly at the limit are kept whole', () => {
    const item = toPdfReportItem({
      changeOrderId: 20,
      job: jobWith({ number: '1'.repeat(50), name: 'a'.repeat(150) }),
      managerName: 'b'.repeat(150),
      managerUnknown: false,
    });

    expect(item.jobNumber).toHaveLength(50);
    expect(item.jobName).toHaveLength(150);
    expect(item.employeeName).toHaveLength(150);
  });

  it('trims before truncating: surrounding spaces do not count toward the limit', () => {
    const item = toPdfReportItem({
      changeOrderId: 20,
      job: jobWith({ number: `   ${'7'.repeat(50)}   ` }),
      managerName: 'Glen Harper',
      managerUnknown: false,
    });

    expect(item.jobNumber).toBe('7'.repeat(50));
  });

  it('does not modify the job it receives', () => {
    const job: Job = Object.freeze({ ...jobs[1], number: ' 2408 ' });

    toPdfReportItem({ changeOrderId: 20, job, managerName: 'Glen Harper', managerUnknown: false });

    expect(job.number).toBe(' 2408 ');
  });
});

describe('MAX_PDF_BATCH (16.1, D16)', () => {
  it('is 50', () => {
    expect(MAX_PDF_BATCH).toBe(50);
  });
});

// @vitest-environment node
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { changeOrders } from '@/mocks/fixtures/changeOrders';
import type { PdfReportItem } from '@/types';
import { createCostsStore } from './costsStore';
import { buildFakePdf } from './fakePdf';
import { createFixtureApiHandlers } from './handlers/fixtureApi';
import { createReportHandlers, pdfBatchUrl, pdfUrl, reportUrls } from './handlers/reports';

// 16.2 (D16): the fake PDF and the MSW handlers of the PDF report endpoints. The server answers
// with the fixture API (as the integration tests and VITE_MOCK_API do), so an id missing from the
// fixtures is a 404.

const BASE = 'http://localhost/api/v2/job-management/reports/change-orders';

const server = setupServer(...createFixtureApiHandlers(createCostsStore()));

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

/** The PDF as a "byte string" (one char per byte), so string offsets are byte offsets. */
function bytesToString(bytes: Uint8Array): string {
  let text = '';
  for (const byte of bytes) text += String.fromCharCode(byte);
  return text;
}

/** Page objects only: `/Type /Pages` also contains "/Type /Page". */
const countPages = (pdf: string) => (pdf.match(/\/Type \/Page\b/g) ?? []).length;

/** The text drawn on each page, in page order, read from the content streams. */
function pageTexts(pdf: string): string[] {
  return [...pdf.matchAll(/stream\n([\s\S]*?)\nendstream/g)].map((match) =>
    [...match[1].matchAll(/\(((?:\\.|[^\\)])*)\) Tj/g)].map((tj) => tj[1]).join('\n'),
  );
}

async function readPdf(response: Response): Promise<string> {
  return bytesToString(new Uint8Array(await response.arrayBuffer()));
}

const postBatch = (body: unknown) =>
  fetch(`${BASE}/pdf`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

const ids = (count: number, from = 1) =>
  Array.from({ length: count }, (_, index) => ({ changeOrderId: from + index }));

describe('buildFakePdf (16.2)', () => {
  it('starts with %PDF- and ends with %%EOF', () => {
    const pdf = bytesToString(buildFakePdf([['MOCK PDF', 'Change order #5']]));

    expect(pdf.startsWith('%PDF-')).toBe(true);
    expect(pdf.endsWith('%%EOF')).toBe(true);
  });

  it.each([1, 2, 3, 50])('has exactly %i /Type /Page objects and /Count for %i reports', (n) => {
    const pages = Array.from({ length: n }, (_, index) => ['MOCK PDF', `Change order #${index}`]);

    const pdf = bytesToString(buildFakePdf(pages));

    expect(countPages(pdf)).toBe(n);
    expect(pdf).toContain(`/Count ${n} `);
  });

  it('draws the lines of each page on its own page, in order', () => {
    const pdf = bytesToString(
      buildFakePdf([
        ['MOCK PDF', 'Change order #5', 'Job 2408 · Main St', 'Prepared by Jane Doe'],
        ['MOCK PDF', 'Change order #6'],
      ]),
    );

    expect(pageTexts(pdf)).toEqual([
      'MOCK PDF\nChange order #5\nJob 2408 \xb7 Main St\nPrepared by Jane Doe',
      'MOCK PDF\nChange order #6',
    ]);
  });

  it('escapes parentheses and backslashes in the text', () => {
    const pdf = bytesToString(buildFakePdf([['Main St (North) \\ A']]));

    expect(pdf).toContain('(Main St \\(North\\) \\\\ A) Tj');
  });

  it('is structurally valid: every xref offset points to its object and startxref to the xref', () => {
    const pdf = bytesToString(buildFakePdf([['A'], ['B']]));

    const xrefAt = Number(/startxref\n(\d+)\n%%EOF$/.exec(pdf)?.[1]);
    expect(pdf.slice(xrefAt, xrefAt + 5)).toBe('xref\n');

    const table = /xref\n0 (\d+)\n([\s\S]*?)trailer/.exec(pdf);
    expect(table).not.toBeNull();
    const size = Number(table?.[1]);
    const entries = (table?.[2] ?? '').split('\n').filter(Boolean);
    expect(entries).toHaveLength(size);
    expect(pdf).toContain(`/Size ${size} `);
    entries.slice(1).forEach((entry, index) => {
      const offset = Number(entry.slice(0, 10));
      expect(pdf.slice(offset).startsWith(`${index + 1} 0 obj\n`), `object ${index + 1}`).toBe(
        true,
      );
    });
  });

  it('every content stream declares its real /Length', () => {
    const pdf = bytesToString(buildFakePdf([['MOCK PDF', 'Change order #20'], ['x']]));

    const streams = [...pdf.matchAll(/<< \/Length (\d+) >>\nstream\n([\s\S]*?)\nendstream/g)];
    expect(streams).toHaveLength(2);
    for (const [, length, content] of streams) expect(content.length).toBe(Number(length));
  });
});

describe('URL helpers (16.2)', () => {
  it('pdfUrl and pdfBatchUrl use the job-management report paths with any origin', () => {
    expect(pdfUrl(20)).toBe('*/api/v2/job-management/reports/change-orders/20/pdf');
    expect(pdfBatchUrl).toBe('*/api/v2/job-management/reports/change-orders/pdf');
    expect(reportUrls.pdf).toBe('*/api/v2/job-management/reports/change-orders/:changeOrderId/pdf');
  });
});

describe('GET …/reports/change-orders/:id/pdf (16.2)', () => {
  it('answers a one-page application/pdf attachment with the job and manager it received', async () => {
    const query = new URLSearchParams({
      jobNumber: '2408',
      jobName: 'Riverside Warehouse',
      employeeName: 'Glen Harper',
    });

    const response = await fetch(`${BASE}/20/pdf?${query.toString()}`);

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/pdf');
    expect(response.headers.get('content-disposition')).toBe(
      'attachment; filename="change-order-20.pdf"',
    );
    const pdf = await readPdf(response);
    expect(pdf.startsWith('%PDF-')).toBe(true);
    expect(countPages(pdf)).toBe(1);
    expect(pageTexts(pdf)).toEqual([
      'MOCK PDF\nChange order #20\nJob 2408 \xb7 Riverside Warehouse\nPrepared by Glen Harper',
    ]);
  });

  it('without job or manager data the page shows only the order', async () => {
    const response = await fetch(`${BASE}/7/pdf`);

    expect(response.status).toBe(200);
    expect(pageTexts(await readPdf(response))).toEqual(['MOCK PDF\nChange order #7']);
  });

  it('404 with the job-management error body for an id missing from the fixtures', async () => {
    const response = await fetch(`${BASE}/999/pdf`);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      message: 'Change order not found with id: 999',
      status: 404,
      timestamp: expect.any(String),
    });
  });

  it('every fixture order has its PDF (any status, DRAFT included)', async () => {
    for (const order of changeOrders) {
      const response = await fetch(`${BASE}/${order.id}/pdf`);
      expect(response.status, `order ${order.id} (${order.orderStatus})`).toBe(200);
    }
  });

  it('createReportHandlers() without orderExists answers any id', async () => {
    server.use(...createReportHandlers());

    const response = await fetch(`${BASE}/999/pdf`);

    expect(response.status).toBe(200);
  });
});

describe('POST …/reports/change-orders/pdf (16.2)', () => {
  // D16's real contract: the body is a bare array of 1 to 50 items.

  it('2 items: one PDF with one page per item, in the order of the array', async () => {
    const items: PdfReportItem[] = [
      {
        changeOrderId: 21,
        jobNumber: '2408',
        jobName: 'Riverside Warehouse',
        employeeName: 'Indy Vaughn',
      },
      { changeOrderId: 20, jobNumber: '2408', jobName: 'Riverside Warehouse' },
    ];

    const response = await postBatch(items);

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/pdf');
    const pdf = await readPdf(response);
    expect(pdf.startsWith('%PDF-')).toBe(true);
    expect(pdf.endsWith('%%EOF')).toBe(true);
    expect(countPages(pdf)).toBe(2);
    expect(pageTexts(pdf)).toEqual([
      'MOCK PDF\nChange order #21\nJob 2408 \xb7 Riverside Warehouse\nPrepared by Indy Vaughn',
      'MOCK PDF\nChange order #20\nJob 2408 \xb7 Riverside Warehouse',
    ]);
  });

  it('1 item (the minimum) answers a 1-page PDF', async () => {
    const response = await postBatch([{ changeOrderId: 20 }]);

    expect(response.status).toBe(200);
    expect(pageTexts(await readPdf(response))).toEqual(['MOCK PDF\nChange order #20']);
  });

  it('50 items (the maximum) answer a 50-page PDF', async () => {
    server.use(...createReportHandlers());

    const response = await postBatch(ids(50));

    expect(response.status).toBe(200);
    expect(countPages(await readPdf(response))).toBe(50);
  });

  it('fields exactly at their limits are accepted', async () => {
    const response = await postBatch([
      {
        changeOrderId: 20,
        jobNumber: '1'.repeat(50),
        jobName: 'a'.repeat(150),
        employeeName: 'b'.repeat(150),
      },
    ]);

    expect(response.status).toBe(200);
  });

  it('repeated ids are not an error: 200 and that report comes out twice, in array order', async () => {
    const response = await postBatch([
      { changeOrderId: 20 },
      { changeOrderId: 21 },
      { changeOrderId: 20 },
    ]);

    expect(response.status).toBe(200);
    const pdf = await readPdf(response);
    expect(countPages(pdf)).toBe(3);
    expect(pageTexts(pdf)).toEqual([
      'MOCK PDF\nChange order #20',
      'MOCK PDF\nChange order #21',
      'MOCK PDF\nChange order #20',
    ]);
  });

  it('Content-Disposition names the file with the jobNumber of the first element', async () => {
    const response = await postBatch([
      { changeOrderId: 21, jobNumber: '2408', jobName: 'Riverside Warehouse' },
      { changeOrderId: 20, jobNumber: '2408', jobName: 'Riverside Warehouse' },
    ]);

    expect(response.status).toBe(200);
    expect(response.headers.get('content-disposition')).toBe(
      'attachment; filename="change-orders-2408.pdf"',
    );
  });

  it('Content-Disposition uses "batch" when the first element has no jobNumber', async () => {
    const response = await postBatch([
      { changeOrderId: 7, employeeName: 'Harley Stone' },
      { changeOrderId: 20, jobNumber: '2408' },
    ]);

    expect(response.status).toBe(200);
    expect(response.headers.get('content-disposition')).toBe(
      'attachment; filename="change-orders-batch.pdf"',
    );
  });

  it.each([
    ['the old { items } object', { items: [{ changeOrderId: 20 }, { changeOrderId: 21 }] }],
    ['an empty object', {}],
    ['a single item object', { changeOrderId: 20 }],
    ['null', null],
    ['a number', 20],
    ['a body that is not JSON', 'not json'],
  ])('400 "Malformed JSON request" without errors for %s', async (_label, body) => {
    const response = await postBatch(body);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      message: 'Malformed JSON request',
      status: 400,
      timestamp: expect.any(String),
    });
  });

  it.each([
    ['0 items', [], 'size'],
    ['51 items', ids(51), 'size'],
    ['an id that is not an integer', [{ changeOrderId: 1.5 }], '[0].changeOrderId'],
    ['a zero id', [{ changeOrderId: 0 }], '[0].changeOrderId'],
    ['a negative id', [{ changeOrderId: -20 }], '[0].changeOrderId'],
    ['a missing id', [{ jobNumber: '2408' }], '[0].changeOrderId'],
    ['an element that is not an object', [20], '[0].changeOrderId'],
    [
      'a bad id in the second element',
      [{ changeOrderId: 20 }, { changeOrderId: 'x' }],
      '[1].changeOrderId',
    ],
    ['a jobNumber over 50', [{ changeOrderId: 20, jobNumber: '1'.repeat(51) }], '[0].jobNumber'],
    ['a jobName over 150', [{ changeOrderId: 20, jobName: 'a'.repeat(151) }], '[0].jobName'],
    [
      'an employeeName over 150',
      [{ changeOrderId: 20, employeeName: 'b'.repeat(151) }],
      '[0].employeeName',
    ],
    ['a jobName that is not text', [{ changeOrderId: 20, jobName: 2408 }], '[0].jobName'],
  ])('400 "Validation failed" for %s, with path %s', async (_label, body, path) => {
    const response = await postBatch(body);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      message: 'Validation failed',
      errors: [{ path, message: expect.any(String) }],
      status: 400,
      timestamp: expect.any(String),
    });
  });

  it('400 "Validation failed" lists every broken rule, in array order', async () => {
    const response = await postBatch([
      { changeOrderId: 20, jobNumber: '1'.repeat(51), employeeName: 'b'.repeat(151) },
      { changeOrderId: -1 },
      { changeOrderId: 21, jobName: 'a'.repeat(151) },
    ]);

    expect(response.status).toBe(400);
    const body = (await response.json()) as { errors: Array<{ path: string }> };
    expect(body.errors.map((error) => error.path)).toEqual([
      '[0].jobNumber',
      '[0].employeeName',
      '[1].changeOrderId',
      '[2].jobName',
    ]);
  });

  it('404 naming the id when one of the ids does not exist', async () => {
    const response = await postBatch([{ changeOrderId: 20 }, { changeOrderId: 999 }]);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      message: 'Change order not found with id: 999',
      status: 404,
      timestamp: expect.any(String),
    });
  });
});

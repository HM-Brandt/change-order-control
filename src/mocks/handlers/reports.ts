import { http, HttpResponse, type HttpHandler } from 'msw';
import type { PdfReportItem } from '@/types';
import { buildFakePdf } from '../fakePdf';
import { errorResponse, validationErrorResponse, type ValidationError } from './errorResponse';

// The PDF report endpoints of D16. `*` matches any origin, as in fixtureApi.ts.

const REPORTS = '*/api/v2/job-management/reports/change-orders';

export const reportUrls = {
  /** `GET`: the PDF of one order. */
  pdf: `${REPORTS}/:changeOrderId/pdf`,
  /** `POST`: one PDF with several orders (batch endpoint; the body is a bare array). */
  pdfBatch: `${REPORTS}/pdf`,
} as const;

/** The `GET` URL of one order's PDF, for per-test overrides. */
export function pdfUrl(changeOrderId: number | string): string {
  return `${REPORTS}/${changeOrderId}/pdf`;
}

/** The URL of the batch `POST`, for per-test overrides. */
export const pdfBatchUrl = reportUrls.pdfBatch;

const MAX_ITEMS = 50;
const MAX_LENGTH = { jobNumber: 50, jobName: 150, employeeName: 150 } as const;

export interface ReportHandlersOptions {
  /** `false`: the order does not exist and the endpoint answers 404. Every id exists by default. */
  orderExists?: (changeOrderId: number) => boolean;
}

const notFound = (id: number) => errorResponse(404, `Change order not found with id: ${id}`);
const malformed = () => errorResponse(400, 'Malformed JSON request');

function parseId(value: unknown): number | null {
  const id = typeof value === 'string' ? Number(value) : value;
  return typeof id === 'number' && Number.isInteger(id) && id > 0 ? id : null;
}

/** The text of one mock page: what the real PDF shows about the order, job and manager. */
function pageLines(item: PdfReportItem): string[] {
  const lines = ['MOCK PDF', `Change order #${item.changeOrderId}`];
  const job = [item.jobNumber, item.jobName].filter(Boolean).join(' · ');
  if (job) lines.push(`Job ${job}`);
  if (item.employeeName) lines.push(`Prepared by ${item.employeeName}`);
  return lines;
}

function pdfResponse(items: PdfReportItem[], filename: string) {
  const bytes = buildFakePdf(items.map(pageLines));
  return HttpResponse.arrayBuffer(bytes.buffer, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
}

type ParsedItems = { items: PdfReportItem[] } | { errors: ValidationError[] };

/**
 * The batch body rules of D16: 1–50 items and the GET's length limits. A repeated id is valid
 * (its page comes out twice). Every broken rule is reported, as the backend does.
 */
function parseBatch(body: unknown[]): ParsedItems {
  if (body.length === 0) {
    return { errors: [{ path: 'size', message: 'must have at least 1 element' }] };
  }
  if (body.length > MAX_ITEMS) {
    return { errors: [{ path: 'size', message: `must have at most ${MAX_ITEMS} elements` }] };
  }

  const errors: ValidationError[] = [];
  const items: PdfReportItem[] = [];
  for (const [index, raw] of body.entries()) {
    const record = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
    const changeOrderId = parseId(record.changeOrderId);
    if (changeOrderId === null) {
      errors.push({ path: `[${index}].changeOrderId`, message: 'must be a positive integer' });
      continue;
    }

    const item: PdfReportItem = { changeOrderId };
    for (const field of ['jobNumber', 'jobName', 'employeeName'] as const) {
      const value = record[field];
      if (value === undefined || value === null) continue;
      if (typeof value !== 'string' || value.length > MAX_LENGTH[field]) {
        errors.push({
          path: `[${index}].${field}`,
          message: `must be at most ${MAX_LENGTH[field]} characters`,
        });
        continue;
      }
      item[field] = value;
    }
    items.push(item);
  }
  return errors.length > 0 ? { errors } : { items };
}

/** `GET …/reports/change-orders/:changeOrderId/pdf`: a one-page mock PDF. */
export function createPdfHandler({ orderExists = () => true }: ReportHandlersOptions = {}) {
  return http.get(reportUrls.pdf, ({ params, request }) => {
    const changeOrderId = parseId(params.changeOrderId);
    if (changeOrderId === null) return errorResponse(400, 'Invalid change order id');
    if (!orderExists(changeOrderId)) return notFound(changeOrderId);

    const query = new URL(request.url).searchParams;
    const item: PdfReportItem = { changeOrderId };
    for (const field of ['jobNumber', 'jobName', 'employeeName'] as const) {
      const value = query.get(field);
      if (value) item[field] = value;
    }
    return pdfResponse([item], `change-order-${changeOrderId}.pdf`);
  });
}

/** `POST …/reports/change-orders/pdf`: a mock PDF with one page per array element, in their order. */
export function createPdfBatchHandler({ orderExists = () => true }: ReportHandlersOptions = {}) {
  return http.post(reportUrls.pdfBatch, async ({ request }) => {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return malformed();
    }
    // The body is the bare array of items; anything else (an `{ items }` object too) is malformed.
    if (!Array.isArray(body)) return malformed();

    const parsed = parseBatch(body);
    if ('errors' in parsed) return validationErrorResponse(parsed.errors);

    const missing = parsed.items.find((item) => !orderExists(item.changeOrderId));
    if (missing) return notFound(missing.changeOrderId);

    const jobNumber = parsed.items[0].jobNumber ?? 'batch';
    return pdfResponse(parsed.items, `change-orders-${jobNumber}.pdf`);
  });
}

/** Both PDF endpoints of D16 (the single `GET` and the batch `POST`). */
export function createReportHandlers(options: ReportHandlersOptions = {}): HttpHandler[] {
  return [createPdfHandler(options), createPdfBatchHandler(options)];
}

import { configure, render, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { QueryClient } from '@tanstack/react-query';
import { http } from 'msw';
import { setupServer } from 'msw/node';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Providers } from '@/app/providers';
import { routes } from '@/app/router';
import { changeOrders } from '@/mocks/fixtures/changeOrders';
import { mockMatchMedia } from '@/test/mockMatchMedia';
import { errorResponse, listHandlers, pdfBatchUrl } from '@/test/listServer';
import { PRELOAD_TIMEOUT, preloadRoutePages } from '@/test/preloadPages';
import { FAKE_BLOB_URL, mockPrintWindow, pdfText, type PrintWindowMock } from '@/test/printWindow';

// Integration tests of "Print selected" in an expanded job (16.4, spec change-order-printing
// "Imprimir varios Change Orders de un job"): the real routes in a memory router, the app's
// Providers with a test QueryClient and MSW with the fixture API, which includes the PDF report
// handlers (D14, D16). `window.open` and the blob URLs are simulated (src/test/printWindow.ts).
//
// Fixtures: job 7 (#2408 "Riverside Warehouse") has 18 orders. Change Order 20 is Glen Harper's
// of 06/04/2026 and Change Order 21 is Indy Vaughn's of 06/06/2026 (both orderNumber 0). Job 8 is
// not in the catalog ("Unknown job") and has only Change Order 7, by Harley Stone.

vi.setConfig({ testTimeout: 30_000 });
configure({ asyncUtilTimeout: 5_000 });

const server = setupServer();

interface PdfRequest {
  method: string;
  path: string;
  query: Record<string, string>;
  body: Promise<unknown> | null;
}

let pdfRequests: PdfRequest[];
let printWindow: PrintWindowMock;

server.events.on('request:start', ({ request }) => {
  const url = new URL(request.url);
  if (!url.pathname.includes('/reports/change-orders')) return;
  pdfRequests.push({
    method: request.method,
    path: url.pathname,
    query: Object.fromEntries(url.searchParams),
    body: request.method === 'POST' ? request.clone().json() : null,
  });
});

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeAll(preloadRoutePages, PRELOAD_TIMEOUT);
beforeEach(() => {
  pdfRequests = [];
  localStorage.setItem('auth_token', 'test-token');
  server.use(...listHandlers());
  printWindow = mockPrintWindow();
});
afterEach(() => {
  printWindow.restore();
  server.resetHandlers();
  localStorage.clear();
});
afterAll(() => server.close());

let restoreMatchMedia: (() => void) | undefined;
afterEach(() => {
  restoreMatchMedia?.();
  restoreMatchMedia = undefined;
});

function renderApp(path = '/') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const user = userEvent.setup({ delay: null });
  render(
    <Providers queryClient={queryClient}>
      <RouterProvider router={router} />
    </Providers>,
  );
  return { router, user };
}

const jobsRegion = () => screen.findByRole('region', { name: 'Jobs with change orders' });
const job2408Button = () => screen.getByRole('button', { name: /Riverside Warehouse/ });
const unknownJobButton = () => screen.getByRole('button', { name: /Unknown job/ });

async function expandJob2408(user: UserEvent) {
  await jobsRegion();
  await user.click(job2408Button());
  await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(18));
}

const selectionBar = () => screen.getByTestId('report-selection-bar');
const selectedCount = () => within(selectionBar()).getByRole('status');
const printSelected = () => screen.getByRole('button', { name: 'Print selected' });
const selectAll = () => screen.getByRole('checkbox', { name: 'Select all reports' });
const checkbox20 = () =>
  screen.getByRole('checkbox', { name: 'Select change order #0 from Glen Harper, 06/04/2026' });
const checkbox21 = () =>
  screen.getByRole('checkbox', { name: 'Select change order #0 from Indy Vaughn, 06/06/2026' });

const job2408 = { jobNumber: '2408', jobName: 'Riverside Warehouse' };

/** Waits until the only tab opened is on the PDF's blob: URL. */
async function tabOnPdf() {
  await waitFor(() => {
    expect(printWindow.tabs).toHaveLength(1);
    expect(printWindow.tabs[0].location.href).toBe(FAKE_BLOB_URL);
  });
}

/** The change orders on each page of the mock PDF, in page order. */
async function ordersInPdf(blob: Blob): Promise<number[]> {
  const pdf = await pdfText(blob);
  return [...pdf.matchAll(/\(Change order #(\d+)\) Tj/g)].map((match) => Number(match[1]));
}

describe('list: Print selected (16.4, D16)', () => {
  it('spec "Imprimir dos reportes": 20 then 21 selected make one POST with 2 items in list order (21, 20) and one PDF with both', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    const { user } = renderApp();
    await expandJob2408(user);

    await user.click(checkbox20());
    await user.click(checkbox21());
    expect(selectedCount()).toHaveTextContent('2 selected');

    await user.click(printSelected());

    expect(printWindow.open).toHaveBeenCalledTimes(1);
    expect(printWindow.open).toHaveBeenCalledWith('', '_blank');
    await tabOnPdf();
    expect(pdfRequests).toHaveLength(1);
    expect(pdfRequests[0].method).toBe('POST');
    expect(pdfRequests[0].path).toBe('/api/v2/job-management/reports/change-orders/pdf');
    // The body is the bare array of D16 (the backend's real contract), not `{ items }`.
    expect(await pdfRequests[0].body).toEqual([
      { changeOrderId: 21, ...job2408, employeeName: 'Indy Vaughn' },
      { changeOrderId: 20, ...job2408, employeeName: 'Glen Harper' },
    ]);
    expect(printWindow.blobs[0].type).toBe('application/pdf');
    expect(await ordersInPdf(printWindow.blobs[0])).toEqual([21, 20]);

    // The selection stays after printing.
    expect(selectedCount()).toHaveTextContent('2 selected');
    expect(checkbox20()).toBeChecked();
    expect(checkbox21()).toBeChecked();
    await waitFor(() => expect(printSelected()).toBeEnabled());
  });

  it('spec "Un solo reporte seleccionado": one report uses the single GET, as "Print" in its detail', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    const { user } = renderApp();
    await expandJob2408(user);

    await user.click(checkbox20());
    expect(selectedCount()).toHaveTextContent('1 selected');
    await user.click(printSelected());

    await tabOnPdf();
    expect(pdfRequests).toEqual([
      {
        method: 'GET',
        path: '/api/v2/job-management/reports/change-orders/20/pdf',
        query: { ...job2408, employeeName: 'Glen Harper' },
        body: null,
      },
    ]);
  });

  it('spec "Sin selección": an expanded job starts with nothing selected and "Print selected" disabled', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    const { user } = renderApp();
    await expandJob2408(user);

    expect(selectedCount()).toHaveTextContent('0 selected');
    expect(printSelected()).toBeDisabled();
    expect(screen.queryAllByRole('checkbox', { checked: true })).toEqual([]);
    // 18 rows plus "Select all".
    expect(screen.getAllByRole('checkbox', { checked: false })).toHaveLength(19);
  });

  it('spec "Seleccionar todos": "Select all" selects the 18 reports; "Print selected" sends them in list order', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    const { user } = renderApp();
    await expandJob2408(user);

    await user.click(selectAll());

    expect(selectedCount()).toHaveTextContent('18 selected');
    for (const item of screen.getAllByRole('listitem')) {
      expect(within(item).getByRole('checkbox')).toBeChecked();
    }

    await user.click(printSelected());
    await tabOnPdf();

    // Date descending, then id descending, computed here from the fixtures.
    const expected = changeOrders
      .filter((order) => order.jobId === 7)
      .sort((a, b) =>
        a.orderDate === b.orderDate ? b.id - a.id : a.orderDate < b.orderDate ? 1 : -1,
      )
      .map((order) => order.id);
    const body = (await pdfRequests[0].body) as Array<{ changeOrderId: number }>;
    expect(Array.isArray(body)).toBe(true);
    expect(body.map((item) => item.changeOrderId)).toEqual(expected);
    expect(await ordersInPdf(printWindow.blobs[0])).toEqual(expected);
  });

  it('spec "Colapsar el job": collapsing and expanding again leaves nothing selected', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    const { user } = renderApp();
    await expandJob2408(user);
    await user.click(checkbox20());
    await user.click(checkbox21());
    expect(selectedCount()).toHaveTextContent('2 selected');

    await user.click(job2408Button());
    await waitFor(() => expect(screen.queryByTestId('report-selection-bar')).toBeNull());
    await user.click(job2408Button());
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(18));

    expect(selectedCount()).toHaveTextContent('0 selected');
    expect(checkbox20()).not.toBeChecked();
    expect(checkbox21()).not.toBeChecked();
    expect(printSelected()).toBeDisabled();
  });

  it('spec "Job o gerente desconocidos": a report of the unknown job 8 is asked without job data', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    const { user } = renderApp();
    await jobsRegion();
    await user.click(unknownJobButton());
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(1));

    await user.click(
      screen.getByRole('checkbox', { name: /^Select change order #1 from Harley Stone/ }),
    );
    await user.click(printSelected());

    await tabOnPdf();
    expect(pdfRequests).toHaveLength(1);
    expect(pdfRequests[0].path).toBe('/api/v2/job-management/reports/change-orders/7/pdf');
    expect(pdfRequests[0].query).toEqual({ employeeName: 'Harley Stone' });
  });

  it('spec "Error al generar el PDF": a 500 of the batch closes the tab, shows the notice and keeps the selection', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    server.use(http.post(pdfBatchUrl, () => errorResponse(500, 'PDF generation failed')));
    const { user } = renderApp();
    await expandJob2408(user);
    await user.click(checkbox20());
    await user.click(checkbox21());

    await user.click(printSelected());

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent("Couldn't generate the PDF.");
    expect(alert).toHaveTextContent('PDF generation failed');
    expect(printWindow.tabs[0].close).toHaveBeenCalledTimes(1);
    expect(printWindow.tabs[0].location.href).toBe('about:blank');
    expect(selectedCount()).toHaveTextContent('2 selected');
  });

  it('spec "Ventana emergente bloqueada": no request and "Allow pop-ups for this site to open the PDF."', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    printWindow.block();
    const { user } = renderApp();
    await expandJob2408(user);
    await user.click(checkbox20());
    await user.click(checkbox21());

    await user.click(printSelected());

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Allow pop-ups for this site to open the PDF.');
    expect(pdfRequests).toEqual([]);
  });

  it('at 375 px (cards) the checkboxes and "Print selected" work the same', async () => {
    restoreMatchMedia = mockMatchMedia(375);
    const { user } = renderApp();
    await expandJob2408(user);
    for (const item of screen.getAllByRole('listitem')) {
      expect(item.querySelector('[data-variant="card"]')).not.toBeNull();
      expect(within(item).getByRole('checkbox')).toBeInTheDocument();
    }
    expect(
      within(selectionBar()).getByRole('checkbox', { name: 'Select all reports' }),
    ).toBeInTheDocument();

    await user.click(checkbox20());
    await user.click(checkbox21());
    await user.click(printSelected());

    await tabOnPdf();
    const body = (await pdfRequests[0].body) as Array<{ changeOrderId: number }>;
    expect(Array.isArray(body)).toBe(true);
    expect(body.map((item) => item.changeOrderId)).toEqual([21, 20]);
  });
});

describe('list: Print selected without React warnings (16.4)', () => {
  it('the page with both snackbars (copy ID and print) logs no duplicate-key error', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const { user } = renderApp();
      await expandJob2408(user);
      await user.click(checkbox20());
      await user.click(printSelected());
      await tabOnPdf();

      const duplicateKeys = consoleError.mock.calls
        .map((args) => args.map(String).join(' '))
        .filter((text) => text.includes('Encountered two children with the same key'));
      expect(duplicateKeys).toEqual([]);
    } finally {
      consoleError.mockRestore();
    }
  });
});

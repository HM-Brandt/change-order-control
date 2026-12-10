import { configure, render, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { QueryClient } from '@tanstack/react-query';
import { http, HttpResponse, type JsonBodyType } from 'msw';
import { setupServer } from 'msw/node';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Providers } from '@/app/providers';
import { routes } from '@/app/router';
import { changeOrder20, changeOrders } from '@/mocks/fixtures/changeOrders';
import { mockMatchMedia } from '@/test/mockMatchMedia';
import {
  buildFakePdf,
  changeOrderUrl,
  errorResponse,
  listHandlers,
  pdfUrl,
} from '@/test/listServer';
import { PRELOAD_TIMEOUT, preloadRoutePages } from '@/test/preloadPages';
import { FAKE_BLOB_URL, mockPrintWindow, pdfText, type PrintWindowMock } from '@/test/printWindow';

// Integration tests of "Print" on the detail page (16.3, spec change-order-printing): the real
// routes in a memory router, the app's Providers with a test QueryClient and MSW with the fixture
// API, which includes the PDF report handlers (D14, D16). `window.open` and the blob URLs are
// simulated (src/test/printWindow.ts).
//
// Fixtures: Change Order 20 (FINALIZED, orderNumber 0) is of job 7 (#2408 "Riverside Warehouse")
// by Glen Harper; Change Order 9 (DRAFT) is of job 7 by Harley Stone; Change Order 7 is of job 8,
// which is not in the job catalog; Change Order 17 has no tasks.

vi.setConfig({ testTimeout: 30_000 });
configure({ asyncUtilTimeout: 5_000 });

const server = setupServer();

interface PdfRequest {
  method: string;
  path: string;
  query: Record<string, string>;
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
beforeEach(() => {
  restoreMatchMedia = mockMatchMedia(1280);
});
afterEach(() => {
  restoreMatchMedia?.();
  restoreMatchMedia = undefined;
});

function renderApp(path = '/change-orders/20') {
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

const printButton = (orderNumber = 0) =>
  screen.getByRole('button', { name: `Print change order #${orderNumber}` });

/** Waits until the costs finished loading (the DetailLayout remounts when they arrive). */
async function costsLoaded() {
  await waitFor(() => {
    expect(screen.getByRole('region', { name: 'Costs' })).toBeInTheDocument();
    expect(screen.queryByRole('progressbar', { name: 'Loading costs…' })).toBeNull();
  });
}

const costsRegion = () => screen.getByRole('region', { name: 'Costs' });

function taskEditor(taskId: number): HTMLElement {
  const editor = within(costsRegion())
    .getAllByRole('region')
    .find((region) => region.dataset.taskId === String(taskId));
  if (!editor) throw new Error(`No cost editor for task ${taskId}`);
  return editor;
}

const lineOf = (scope: HTMLElement, n: number) =>
  within(scope).getByRole('group', { name: `Line ${n}` });
const field = (line: HTMLElement, name: 'Quantity' | 'Hours' | 'Rate') =>
  within(line).getByRole('textbox', { name });

/** "Add line" in task 19 with Foreman 1 × 6 × 117 ($702.00), left unsaved. */
async function addUnsavedLine(user: UserEvent) {
  await user.click(within(taskEditor(19)).getByRole('button', { name: 'Add line' }));
  const line = lineOf(taskEditor(19), 1);
  await user.selectOptions(within(line).getByRole('combobox', { name: 'Category' }), 'FOREMAN');
  await user.type(field(line, 'Quantity'), '1');
  await user.type(field(line, 'Hours'), '6');
  await user.type(field(line, 'Rate'), '117');
}

/** Waits until the only tab opened is on the PDF's blob: URL. */
async function tabOnPdf() {
  await waitFor(() => {
    expect(printWindow.tabs).toHaveLength(1);
    expect(printWindow.tabs[0].location.href).toBe(FAKE_BLOB_URL);
  });
}

describe('detail: Print (16.3, D16)', () => {
  it('"Print" sits next to "Back to jobs"', async () => {
    renderApp();
    await costsLoaded();

    const back = screen.getByRole('link', { name: 'Back to jobs' });
    const print = printButton();
    expect(print).toHaveTextContent(/^Print$/);
    expect(print).toBeEnabled();
    expect(back.parentElement).toBe(print.parentElement);
  });

  it('spec "Imprimir desde el detalle": FINALIZED Change Order 20 asks the GET with job 2408, "Riverside Warehouse" and "Glen Harper" and the tab ends on the PDF', async () => {
    const { user } = renderApp();
    await costsLoaded();

    await user.click(printButton());

    expect(printWindow.open).toHaveBeenCalledWith('', '_blank');
    await tabOnPdf();
    expect(pdfRequests).toEqual([
      {
        method: 'GET',
        path: '/api/v2/job-management/reports/change-orders/20/pdf',
        query: { jobNumber: '2408', jobName: 'Riverside Warehouse', employeeName: 'Glen Harper' },
      },
    ]);
    // The PDF the tab opens is Change Order 20's, with the job and the manager.
    expect(printWindow.blobs).toHaveLength(1);
    expect(printWindow.blobs[0].type).toBe('application/pdf');
    const pdf = await pdfText(printWindow.blobs[0]);
    expect(pdf.startsWith('%PDF-')).toBe(true);
    expect(pdf).toContain('(Change order #20) Tj');
    expect(pdf).toContain('(Job 2408 \xb7 Riverside Warehouse) Tj');
    expect(pdf).toContain('(Prepared by Glen Harper) Tj');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('spec "Imprimir un DRAFT": DRAFT Change Order 9 is read only but "Print" works, with its job and manager', async () => {
    const order9 = changeOrders.find((order) => order.id === 9);
    expect(order9?.orderStatus).toBe('DRAFT');
    const { user } = renderApp('/change-orders/9');
    await costsLoaded();
    expect(within(costsRegion()).getByRole('status')).toHaveTextContent('Read only');

    expect(printButton()).toBeEnabled();
    await user.click(printButton());

    await tabOnPdf();
    expect(pdfRequests).toEqual([
      {
        method: 'GET',
        path: '/api/v2/job-management/reports/change-orders/9/pdf',
        query: { jobNumber: '2408', jobName: 'Riverside Warehouse', employeeName: 'Harley Stone' },
      },
    ]);
  });

  it('spec "Job o gerente desconocidos": Change Order 7 of job 8 (not in the catalog) sends no job data, never "Unknown job"', async () => {
    const { user } = renderApp('/change-orders/7');
    await costsLoaded();

    await user.click(printButton(1));

    await tabOnPdf();
    expect(pdfRequests).toHaveLength(1);
    expect(pdfRequests[0].path).toBe('/api/v2/job-management/reports/change-orders/7/pdf');
    expect(pdfRequests[0].query).toEqual({ employeeName: 'Harley Stone' });
  });

  it('spec "Job o gerente desconocidos": an unknown employee (99) sends no employeeName, never "Employee #99"', async () => {
    server.use(
      http.get(changeOrderUrl(20), () =>
        HttpResponse.json({ ...changeOrder20, employeeId: 99 } as unknown as JsonBodyType),
      ),
    );
    const { user } = renderApp();
    await costsLoaded();
    expect(screen.getAllByText('Employee #99').length).toBeGreaterThan(0);

    await user.click(printButton());

    await tabOnPdf();
    expect(pdfRequests[0].query).toEqual({ jobNumber: '2408', jobName: 'Riverside Warehouse' });
  });

  it('"Print" is there for an order without tasks (Change Order 17)', async () => {
    const { user } = renderApp('/change-orders/17');
    await screen.findByRole('heading', { level: 1, name: 'Riverside Warehouse' });

    await user.click(printButton());

    await tabOnPdf();
    expect(pdfRequests[0].path).toBe('/api/v2/job-management/reports/change-orders/17/pdf');
  });

  it('while the PDF is generated "Print" is disabled', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.get(pdfUrl(20), async () => {
        await gate;
        return HttpResponse.arrayBuffer(buildFakePdf([['MOCK PDF']]).buffer, {
          headers: { 'Content-Type': 'application/pdf' },
        });
      }),
    );
    const { user } = renderApp();
    await costsLoaded();

    await user.click(printButton());

    await waitFor(() => expect(printButton()).toBeDisabled());
    expect(printWindow.tabs[0].document.body.textContent).toBe('Preparing PDF…');
    release();
    await tabOnPdf();
    await waitFor(() => expect(printButton()).toBeEnabled());
    expect(pdfRequests).toHaveLength(1);
  });

  it('spec "Imprimir con cambios sin guardar": asks first; Cancel prints nothing; "Print anyway" prints and keeps the changes', async () => {
    const { user } = renderApp();
    await costsLoaded();
    await addUnsavedLine(user);
    expect(screen.getByRole('button', { name: 'Save costs' })).toBeEnabled();

    await user.click(printButton());

    const dialog = await screen.findByRole('dialog', { name: 'Print the saved version?' });
    expect(dialog).toHaveTextContent(
      "The PDF shows the last saved costs. Your unsaved changes won't appear.",
    );
    expect(printWindow.open).not.toHaveBeenCalled();
    expect(pdfRequests).toEqual([]);

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Print the saved version?' })).toBeNull(),
    );
    expect(printWindow.open).not.toHaveBeenCalled();
    expect(pdfRequests).toEqual([]);

    await user.click(printButton());
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Print the saved version?' })).getByRole(
        'button',
        { name: 'Print anyway' },
      ),
    );

    expect(printWindow.open).toHaveBeenCalledTimes(1);
    await tabOnPdf();
    expect(pdfRequests).toHaveLength(1);
    expect(pdfRequests[0].path).toBe('/api/v2/job-management/reports/change-orders/20/pdf');
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Print the saved version?' })).toBeNull(),
    );
    // The unsaved line is still there, still unsaved.
    const line = lineOf(taskEditor(19), 1);
    expect(field(line, 'Quantity')).toHaveValue('1');
    expect(field(line, 'Hours')).toHaveValue('6');
    expect(field(line, 'Rate')).toHaveValue('117');
    expect(within(line).getByText('$702.00')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save costs' })).toBeEnabled();
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
  });

  it('without unsaved changes "Print" does not ask', async () => {
    const { user } = renderApp();
    await costsLoaded();

    await user.click(printButton());

    await tabOnPdf();
    expect(screen.queryByRole('dialog', { name: 'Print the saved version?' })).toBeNull();
  });

  it.each([
    [404, 'Change order not found with id: 20'],
    [500, 'PDF generation failed'],
  ])(
    'spec "Error al generar el PDF": a %i closes the tab and shows "Couldn\'t generate the PDF."',
    async (status, message) => {
      server.use(http.get(pdfUrl(20), () => errorResponse(status, message)));
      const { user } = renderApp();
      await costsLoaded();

      await user.click(printButton());

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent("Couldn't generate the PDF.");
      expect(alert).toHaveTextContent(message);
      expect(printWindow.tabs).toHaveLength(1);
      expect(printWindow.tabs[0].close).toHaveBeenCalledTimes(1);
      expect(printWindow.tabs[0].location.href).toBe('about:blank');
      expect(printWindow.blobs).toEqual([]);
      await waitFor(() => expect(printButton()).toBeEnabled());
    },
  );

  it('spec "Ventana emergente bloqueada": no PDF request and "Allow pop-ups for this site to open the PDF."', async () => {
    printWindow.block();
    const { user } = renderApp();
    await costsLoaded();

    await user.click(printButton());

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Allow pop-ups for this site to open the PDF.');
    expect(printWindow.open).toHaveBeenCalledTimes(1);
    expect(pdfRequests).toEqual([]);
    expect(printButton()).toBeEnabled();
  });
});

describe('detail: Print without React warnings (16.3)', () => {
  it('the page with both snackbars (copy ID and print) logs no duplicate-key error', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const { user } = renderApp();
      await costsLoaded();
      await user.click(printButton());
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

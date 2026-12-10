import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildFakePdf, errorResponse, listHandlers, pdfUrl } from '@/test/listServer';
import { renderWithTheme } from '@/test/renderWithTheme';
import type { PdfReportItem } from '@/types';
import { usePrintPdf } from './usePrintPdf';

// 16.1 (D16): usePrintPdf with `window.open` and `URL.createObjectURL` simulated (jsdom has
// neither a real tab nor blob URLs) and MSW with the fixture API, which includes the report
// handlers (an id missing from the fixtures is a 404).

const server = setupServer();

interface Recorded {
  method: string;
  path: string;
  query: Record<string, string>;
  body: Promise<unknown> | null;
}

let requests: Recorded[];

server.events.on('request:start', ({ request }) => {
  const url = new URL(request.url);
  if (!url.pathname.includes('/reports/change-orders')) return;
  requests.push({
    method: request.method,
    path: url.pathname,
    query: Object.fromEntries(url.searchParams),
    body: request.method === 'POST' ? request.clone().json() : null,
  });
});

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterAll(() => server.close());

// --- The simulated tab and blob URLs ---------------------------------------------------------

interface FakeTab {
  location: { href: string };
  closed: boolean;
  close: ReturnType<typeof vi.fn>;
  document: { title: string; body: { textContent: string } };
}

function fakeTab(): FakeTab {
  const tab: FakeTab = {
    location: { href: 'about:blank' },
    closed: false,
    close: vi.fn(() => {
      tab.closed = true;
    }),
    document: { title: '', body: { textContent: '' } },
  };
  return tab;
}

const BLOB_URL = 'blob:http://localhost/3f1c-pdf';

let tab: FakeTab;
let openSpy: ReturnType<typeof vi.spyOn>;
let createObjectURL: ReturnType<typeof vi.fn<(blob: Blob) => string>>;
let revokeObjectURL: ReturnType<typeof vi.fn<(url: string) => void>>;

function defineUrlStatic(name: 'createObjectURL' | 'revokeObjectURL', value: unknown) {
  Object.defineProperty(URL, name, { configurable: true, writable: true, value });
}

beforeEach(() => {
  requests = [];
  localStorage.setItem('auth_token', 'test-token');
  server.use(...listHandlers());
  tab = fakeTab();
  openSpy = vi.spyOn(window, 'open').mockImplementation(() => tab as unknown as Window);
  createObjectURL = vi.fn<(blob: Blob) => string>(() => BLOB_URL);
  revokeObjectURL = vi.fn<(url: string) => void>();
  defineUrlStatic('createObjectURL', createObjectURL);
  defineUrlStatic('revokeObjectURL', revokeObjectURL);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  server.resetHandlers();
  localStorage.clear();
  delete (URL as { createObjectURL?: unknown }).createObjectURL;
  delete (URL as { revokeObjectURL?: unknown }).revokeObjectURL;
});

// --- Harness -----------------------------------------------------------------------------------

/** Change Order 20 of job 7 (#2408) by Glen Harper, as the detail page sends it. */
const item20: PdfReportItem = {
  changeOrderId: 20,
  jobNumber: '2408',
  jobName: 'Riverside Warehouse',
  employeeName: 'Glen Harper',
};
const item21: PdfReportItem = {
  changeOrderId: 21,
  jobNumber: '2408',
  jobName: 'Riverside Warehouse',
  employeeName: 'Indy Vaughn',
};

function Harness({ items }: { items: PdfReportItem[] }) {
  const { print, printing, snackbar } = usePrintPdf();
  return (
    <>
      <button type="button" onClick={() => print(items)}>
        Print it
      </button>
      <output aria-label="printing">{String(printing)}</output>
      {snackbar}
    </>
  );
}

function renderHarness(items: PdfReportItem[]) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const user = userEvent.setup({ delay: null });
  renderWithTheme(
    <QueryClientProvider client={queryClient}>
      <Harness items={items} />
    </QueryClientProvider>,
  );
  return { user, button: screen.getByRole('button', { name: 'Print it' }) };
}

const printingText = () => screen.getByLabelText('printing').textContent;

/** Holds the PDF response of `url` until `release()` is called. */
function holdPdf(url: string) {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  server.use(
    http.get(url, async () => {
      await gate;
      return HttpResponse.arrayBuffer(buildFakePdf([['MOCK PDF']]).buffer, {
        headers: { 'Content-Type': 'application/pdf' },
      });
    }),
  );
  return { release: () => release() };
}

// --- Tests -------------------------------------------------------------------------------------

describe('usePrintPdf (16.1, D16)', () => {
  it('success: opens the tab in the click with "Preparing PDF…", and it ends on the blob: URL of the PDF', async () => {
    const { release } = holdPdf(pdfUrl(20));
    const { user, button } = renderHarness([item20]);

    await user.click(button);

    // The tab is opened in the click itself, before the PDF arrives.
    expect(openSpy).toHaveBeenCalledTimes(1);
    expect(openSpy).toHaveBeenCalledWith('', '_blank');
    expect(tab.document.title).toBe('Preparing PDF…');
    expect(tab.document.body.textContent).toBe('Preparing PDF…');
    expect(tab.location.href).toBe('about:blank');

    release();

    await waitFor(() => expect(tab.location.href).toBe(BLOB_URL));
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    const blob = createObjectURL.mock.calls[0][0];
    expect(blob.type).toBe('application/pdf');
    expect((await blob.text()).startsWith('%PDF-')).toBe(true);
    expect(tab.close).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).toBeNull();
    await waitFor(() => expect(printingText()).toBe('false'));
  });

  it('success: the blob: URL is revoked 60 s later, not before (fake timers)', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout'] });
    const { user, button } = renderHarness([item20]);

    await user.click(button);
    await waitFor(() => expect(tab.location.href).toBe(BLOB_URL));

    act(() => {
      vi.advanceTimersByTime(59_000);
    });
    expect(revokeObjectURL).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(revokeObjectURL).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith(BLOB_URL);
  });

  it('one item asks the single GET with jobNumber, jobName and employeeName', async () => {
    const { user, button } = renderHarness([item20]);

    await user.click(button);
    await waitFor(() => expect(tab.location.href).toBe(BLOB_URL));

    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      method: 'GET',
      path: '/api/v2/job-management/reports/change-orders/20/pdf',
      query: { jobNumber: '2408', jobName: 'Riverside Warehouse', employeeName: 'Glen Harper' },
    });
  });

  it('one item without job or manager data sends no empty query params', async () => {
    const { user, button } = renderHarness([{ changeOrderId: 7 }]);

    await user.click(button);
    await waitFor(() => expect(tab.location.href).toBe(BLOB_URL));

    expect(requests).toHaveLength(1);
    expect(requests[0].path).toBe('/api/v2/job-management/reports/change-orders/7/pdf');
    expect(requests[0].query).toEqual({});
  });

  it('two items ask the batch POST once, with both items in their order', async () => {
    const { user, button } = renderHarness([item21, item20]);

    await user.click(button);
    await waitFor(() => expect(tab.location.href).toBe(BLOB_URL));

    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe('POST');
    expect(requests[0].path).toBe('/api/v2/job-management/reports/change-orders/pdf');
    // The bare array of D16, not `{ items }`.
    expect(await requests[0].body).toEqual([item21, item20]);
    const blob = createObjectURL.mock.calls[0][0];
    expect(blob.type).toBe('application/pdf');
    // The mock answers one page per item.
    expect((await blob.text()).match(/\/Type \/Page\b/g)).toHaveLength(2);
  });

  it('spec "Error al generar el PDF" (404): closes the tab and shows "Couldn\'t generate the PDF." with the server message', async () => {
    const { user, button } = renderHarness([{ changeOrderId: 999 }]);

    await user.click(button);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent("Couldn't generate the PDF.");
    expect(alert).toHaveTextContent('Change order not found with id: 999');
    expect(tab.close).toHaveBeenCalledTimes(1);
    expect(tab.location.href).toBe('about:blank');
    expect(createObjectURL).not.toHaveBeenCalled();
    await waitFor(() => expect(printingText()).toBe('false'));
  });

  it('spec "Error al generar el PDF" (500): closes the tab and shows the notice', async () => {
    server.use(http.get(pdfUrl(20), () => errorResponse(500, 'PDF generation failed')));
    const { user, button } = renderHarness([item20]);

    await user.click(button);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent("Couldn't generate the PDF.");
    expect(alert).toHaveTextContent('PDF generation failed');
    expect(tab.close).toHaveBeenCalledTimes(1);
    expect(tab.location.href).toBe('about:blank');
  });

  it('after a failure a new click prints again', async () => {
    server.use(http.get(pdfUrl(20), () => errorResponse(500), { once: true }));
    const { user, button } = renderHarness([item20]);

    await user.click(button);
    await screen.findByRole('alert');
    await waitFor(() => expect(printingText()).toBe('false'));

    tab = fakeTab();
    await user.click(button);

    await waitFor(() => expect(tab.location.href).toBe(BLOB_URL));
    expect(openSpy).toHaveBeenCalledTimes(2);
    expect(requests).toHaveLength(2);
  });

  it('spec "Ventana emergente bloqueada": window.open returns null, so no request and "Allow pop-ups…"', async () => {
    openSpy.mockImplementation(() => null);
    const { user, button } = renderHarness([item20]);

    await user.click(button);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Allow pop-ups for this site to open the PDF.');
    expect(openSpy).toHaveBeenCalledTimes(1);
    expect(requests).toEqual([]);
    expect(createObjectURL).not.toHaveBeenCalled();
    expect(printingText()).toBe('false');
  });

  it('a double click in the same tick opens one tab and makes one request', async () => {
    const { button } = renderHarness([item20]);

    act(() => {
      button.click();
      button.click();
    });

    await waitFor(() => expect(tab.location.href).toBe(BLOB_URL));
    expect(openSpy).toHaveBeenCalledTimes(1);
    expect(requests).toHaveLength(1);
  });

  it('a second click while printing makes no other request and opens no other tab', async () => {
    const { release } = holdPdf(pdfUrl(20));
    const { user, button } = renderHarness([item20]);

    await user.click(button);
    await waitFor(() => expect(printingText()).toBe('true'));

    await user.click(button);

    expect(openSpy).toHaveBeenCalledTimes(1);
    expect(requests).toHaveLength(1);

    release();
    await waitFor(() => expect(tab.location.href).toBe(BLOB_URL));
    await waitFor(() => expect(printingText()).toBe('false'));
    expect(requests).toHaveLength(1);
  });

  it('a tab closed by the user before the PDF arrives: the URL is revoked at once and the tab is not navigated', async () => {
    const { release } = holdPdf(pdfUrl(20));
    const { user, button } = renderHarness([item20]);

    await user.click(button);
    tab.closed = true;
    release();

    await waitFor(() => expect(revokeObjectURL).toHaveBeenCalledWith(BLOB_URL));
    expect(tab.location.href).toBe('about:blank');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('an empty list does nothing: no tab and no request', async () => {
    const { user, button } = renderHarness([]);

    await user.click(button);

    expect(openSpy).not.toHaveBeenCalled();
    expect(requests).toEqual([]);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

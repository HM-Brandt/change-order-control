import { bypass, type HttpHandler } from 'msw';
import { setupWorker, type StartOptions } from 'msw/browser';
import { env } from '@/lib/env';
import type { ChangeOrderResponseDTO } from '@/types';
import { createCostsStore } from './costsStore';
import { createAuthHandlers } from './handlers/auth';
import { createAmountOverlayHandlers, createCostsHandlers, type LoadOrder } from './handlers/costs';
import { createFixtureApiHandlers } from './handlers/fixtureApi';
import { createPdfBatchHandler } from './handlers/reports';

// Dev only (D8): main.tsx imports this module dynamically behind import.meta.env.DEV.
// Two modes: VITE_MOCK_API mocks every endpoint with the fixtures (e2e tests), PDF reports
// included; otherwise only `/costs` (VITE_MOCK_COSTS) and/or the batch PDF `POST`
// (VITE_MOCK_PDF_BATCH, D16) are mocked, over the real API. The single PDF `GET` stays real.

/** Reads the real order (status and tasks) from job-management with the app's own token. */
const loadOrderFromApi: LoadOrder = async (id, request) => {
  const url = new URL(request.url);
  url.pathname = url.pathname.replace(/\/costs\/?$/, '');
  const headers = new Headers();
  const authorization = request.headers.get('Authorization');
  if (authorization) headers.set('Authorization', authorization);

  const response = await fetch(bypass(new Request(url, { headers })));
  if (response.status === 404) return null;
  // Any other failure (a 401 included, so the app refreshes the session) reaches the app as is.
  if (!response.ok) {
    throw new Response(await response.text(), {
      status: response.status,
      statusText: response.statusText,
      headers: { 'content-type': response.headers.get('content-type') ?? 'text/plain' },
    });
  }
  const order = (await response.json()) as ChangeOrderResponseDTO;
  return order.id === id ? order : null;
};

function createHandlers(): HttpHandler[] {
  const store = createCostsStore();
  if (env.mockApi) return [...createAuthHandlers(), ...createFixtureApiHandlers(store)];
  const handlers: HttpHandler[] = [];
  if (env.mockCosts) {
    handlers.push(
      ...createCostsHandlers({ store, loadOrder: loadOrderFromApi }),
      ...createAmountOverlayHandlers(store),
    );
  }
  // Every id exists here: the real orders are not known, and the PDF is fake anyway.
  if (env.mockPdfBatch) handlers.push(createPdfBatchHandler());
  return handlers;
}

/**
 * Mock API mode: Vite's own requests (modules, assets) pass through quietly, but an `/api/...`
 * request without a handler is logged, so a missing mock shows up in the console (and the e2e run).
 */
const reportUnhandledApi: StartOptions['onUnhandledFrame'] = ({ frame }) => {
  if (frame.protocol !== 'http') return;
  const { request } = frame.data as { request: Request };
  if (new URL(request.url).pathname.startsWith('/api/')) {
    console.error(`[MSW] No mock for ${request.method} ${request.url}`);
  }
};

const worker = setupWorker(...createHandlers());

export async function startMockWorker(): Promise<void> {
  await worker.start({
    serviceWorker: { url: `${import.meta.env.BASE_URL}mockServiceWorker.js` },
    onUnhandledFrame: env.mockApi ? reportUnhandledApi : 'bypass',
  });
}

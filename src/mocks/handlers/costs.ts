import { bypass, http, HttpResponse, type HttpHandler } from 'msw';
import type {
  ApiErrorBody,
  ChangeOrderCosts,
  ChangeOrderResponseDTO,
  SaveCostsRequest,
} from '@/types';
import type { CostsStore } from '../costsStore';
import { validateCosts, type CostsValidationError } from '../validateCosts';

/**
 * Loads the real order (status and tasks) the costs belong to. Resolves `null` when it does not
 * exist; may throw a `Response` to answer the app with it as is (for example a 401).
 */
export type LoadOrder = (id: number, request: Request) => Promise<ChangeOrderResponseDTO | null>;

// `*` matches any origin, so the handlers work with VITE_JOB_MANAGEMENT_URL set or empty.
const CHANGE_ORDER = '*/api/v2/job-management/change-order';

function errorBody(status: number, message: string): ApiErrorBody {
  return { message, status, timestamp: new Date().toISOString() };
}

const notFound = () => HttpResponse.json(errorBody(404, 'Change order not found'), { status: 404 });

function parseId(value: string | readonly string[] | undefined): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/** All the order's tasks with no lines: what the GET answers before anything is saved. */
function emptyCosts(order: ChangeOrderResponseDTO): ChangeOrderCosts {
  return {
    changeOrderId: order.id,
    subtotal: 0,
    // The order's own adjustment; read defensively in case the real DTO leaves it out.
    adjustmentPercent: order.adjustmentPercent ?? 0,
    adjustmentLabel: order.adjustmentLabel ?? null,
    adjustmentAmount: 0,
    amount: 0,
    tasks: order.tasks.map((task) => ({ taskId: task.id, subtotal: 0, lines: [] })),
  };
}

/** `GET` and `PUT .../change-order/:id/costs` with the rules of D7 (D8). */
export function createCostsHandlers(options: {
  store: CostsStore;
  loadOrder: LoadOrder;
}): HttpHandler[] {
  const { store, loadOrder } = options;

  async function findOrder(
    rawId: string | readonly string[] | undefined,
    request: Request,
  ): Promise<ChangeOrderResponseDTO | null> {
    const id = parseId(rawId);
    return id === null ? null : loadOrder(id, request);
  }

  return [
    http.get(`${CHANGE_ORDER}/:id/costs`, async ({ params, request }) => {
      const order = await findOrder(params.id, request);
      if (!order) return notFound();
      return HttpResponse.json(store.get(order.id) ?? emptyCosts(order));
    }),

    http.put(`${CHANGE_ORDER}/:id/costs`, async ({ params, request }) => {
      const order = await findOrder(params.id, request);
      if (!order) return notFound();

      if (order.orderStatus !== 'FINALIZED') {
        return HttpResponse.json(
          errorBody(409, 'Costs can only be saved on finalized change orders'),
          { status: 409 },
        );
      }

      let body: unknown;
      try {
        body = await request.json();
      } catch {
        body = undefined;
      }
      const errors: CostsValidationError[] = validateCosts(order, body);
      if (errors.length > 0) {
        return HttpResponse.json(
          { ...errorBody(400, 'Validation failed'), errors },
          { status: 400 },
        );
      }

      return HttpResponse.json(store.save(order, body as SaveCostsRequest));
    }),
  ];
}

/**
 * Replaces `amount` and the adjustment with the mock's saved ones on the orders that have costs
 * saved.
 */
export function applyStoredAmounts(
  orders: ChangeOrderResponseDTO[],
  store: CostsStore,
): ChangeOrderResponseDTO[] {
  return orders.map((order) => {
    const overlay = store.storedOverlay(order.id);
    return overlay === undefined ? order : { ...order, ...overlay };
  });
}

/** Copy of a real error response; only content-type is kept because the body is already decoded. */
async function copyResponse(response: Response): Promise<Response> {
  const headers = new Headers();
  const contentType = response.headers.get('content-type');
  if (contentType) headers.set('content-type', contentType);
  return new Response(await response.text(), {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

/**
 * Passes the real change-order reads through and overlays the mock's saved `amount` and
 * adjustment, so the list's "pending costs" count and the totals reflect what was saved in the mock.
 */
export function createAmountOverlayHandlers(store: CostsStore): HttpHandler[] {
  async function overlay<T>(request: Request, apply: (data: T) => T): Promise<Response> {
    const response = await fetch(bypass(request));
    if (!response.ok) return copyResponse(response);
    const data = (await response.json()) as T;
    return Response.json(apply(data), {
      status: response.status,
      statusText: response.statusText,
    });
  }

  const overlayList = (orders: ChangeOrderResponseDTO[]) => applyStoredAmounts(orders, store);
  const overlayOne = (order: ChangeOrderResponseDTO) => applyStoredAmounts([order], store)[0];

  // `all` and `job/:jobId` go before `:id` so that `:id` never captures the word "all".
  return [
    http.get(`${CHANGE_ORDER}/all`, ({ request }) => overlay(request, overlayList)),
    http.get(`${CHANGE_ORDER}/job/:jobId`, ({ request }) => overlay(request, overlayList)),
    http.get(`${CHANGE_ORDER}/:id`, ({ request }) => overlay(request, overlayOne)),
  ];
}

import { delay, http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionEndReason } from '@/auth';

const CHANGE_ORDER = '*/api/v2/job-management/change-order/:id';
const REFRESH = '*/api/auth/refresh';
const JOBS = '*/api/v1/job';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

// `inFlight`, `lastEndReason` and the session listeners live in module state: fresh modules per test.
async function load() {
  vi.resetModules();
  const api = await import('./http');
  const auth = await import('@/auth');
  return { ...api, ...auth };
}

const cleanups: Array<() => void> = [];

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  while (cleanups.length) cleanups.pop()?.();
  localStorage.clear();
});

function signIn(token = 'access-old', refreshToken: string | null = 'refresh-1') {
  localStorage.setItem('auth_token', token);
  if (refreshToken) localStorage.setItem('refresh_token', refreshToken);
}

/** Like the real gateway: 401 with an empty body and no content-type. */
function unauthorized() {
  return new HttpResponse(null, { status: 401 });
}

/** Records the Authorization header of every hit; answers 200 only to `validToken`. */
function protectedChangeOrder(validToken: string | null, onHit?: (auth: string | null) => void) {
  const seen: Array<string | null> = [];
  server.use(
    http.get(CHANGE_ORDER, ({ request, params }) => {
      const auth = request.headers.get('authorization');
      seen.push(auth);
      onHit?.(auth);
      if (validToken && auth === `Bearer ${validToken}`) {
        return HttpResponse.json({ id: Number(params.id) });
      }
      return unauthorized();
    }),
  );
  return seen;
}

/** Successful refresh that rotates both tokens; counts calls and records bodies. */
function refreshSucceeds(token = 'access-new', refreshToken = 'refresh-2', wait = 50) {
  const bodies: unknown[] = [];
  server.use(
    http.post(REFRESH, async ({ request }) => {
      bodies.push(await request.json());
      await delay(wait);
      return HttpResponse.json({ token, refreshToken, userId: 'user-1' });
    }),
  );
  return bodies;
}

function stubNavigatorLocks() {
  const request = vi.fn((_name: string, callback: () => Promise<unknown>) => callback());
  Object.defineProperty(navigator, 'locks', { value: { request }, configurable: true });
  cleanups.push(() => {
    delete (navigator as { locks?: unknown }).locks;
  });
  return request;
}

function watchSessionEnding(onSessionEnding: (l: (r: SessionEndReason) => void) => () => void) {
  const listener = vi.fn<(reason: SessionEndReason) => void>();
  cleanups.push(onSessionEnding(listener));
  return listener;
}

describe('Authorization header', () => {
  it('jobManagement sends Bearer with the current auth_token', async () => {
    const { jobManagement } = await load();
    signIn('access-1');
    const seen = protectedChangeOrder('access-1');

    const response = await jobManagement.get('/change-order/20');

    expect(response.status).toBe(200);
    expect(response.data).toEqual({ id: 20 });
    expect(seen).toEqual(['Bearer access-1']);
  });

  it('gateway sends Bearer with the current auth_token', async () => {
    const { gateway } = await load();
    signIn('access-1');
    const seen: Array<string | null> = [];
    server.use(
      http.get(JOBS, ({ request }) => {
        seen.push(request.headers.get('authorization'));
        return HttpResponse.json([]);
      }),
    );

    await gateway.get('/api/v1/job');

    expect(seen).toEqual(['Bearer access-1']);
  });

  it('a new login in another tab is used by the next request (no cached token)', async () => {
    const { jobManagement } = await load();
    signIn('access-1');
    const seen: Array<string | null> = [];
    server.use(
      http.get(CHANGE_ORDER, ({ request }) => {
        seen.push(request.headers.get('authorization'));
        return HttpResponse.json({});
      }),
    );

    await jobManagement.get('/change-order/20');
    localStorage.setItem('auth_token', 'access-from-other-tab');
    await jobManagement.get('/change-order/20');

    expect(seen).toEqual(['Bearer access-1', 'Bearer access-from-other-tab']);
  });
});

describe('401 and refresh (D6)', () => {
  it('refreshes once, stores both new tokens and completes the original request', async () => {
    const { jobManagement } = await load();
    signIn('access-old', 'refresh-1');
    const seen = protectedChangeOrder('access-new');
    const refreshBodies = refreshSucceeds('access-new', 'refresh-2');

    const response = await jobManagement.get('/change-order/20');

    expect(response.status).toBe(200);
    expect(response.data).toEqual({ id: 20 });
    expect(refreshBodies).toEqual([{ refreshToken: 'refresh-1' }]);
    expect(seen).toEqual(['Bearer access-old', 'Bearer access-new']);
    expect(localStorage.getItem('auth_token')).toBe('access-new');
    expect(localStorage.getItem('refresh_token')).toBe('refresh-2');
  });

  it('keeps the current refresh_token when the refresh response brings none', async () => {
    const { jobManagement } = await load();
    signIn('access-old', 'refresh-1');
    protectedChangeOrder('access-new');
    server.use(
      http.post(REFRESH, () => HttpResponse.json({ token: 'access-new', userId: 'user-1' })),
    );

    await jobManagement.get('/change-order/20');

    expect(localStorage.getItem('auth_token')).toBe('access-new');
    expect(localStorage.getItem('refresh_token')).toBe('refresh-1');
  });

  describe.each([
    { locks: false, label: 'without navigator.locks' },
    { locks: true, label: 'with navigator.locks' },
  ])('three requests expiring together ($label)', ({ locks }) => {
    it('makes exactly one call to /api/auth/refresh and retries the three with the new token', async () => {
      const lockRequest = locks ? stubNavigatorLocks() : null;
      const { jobManagement } = await load();
      signIn('access-old', 'refresh-1');
      const seen = protectedChangeOrder('access-new');
      const refreshBodies = refreshSucceeds('access-new', 'refresh-2');

      const responses = await Promise.all([
        jobManagement.get('/change-order/20'),
        jobManagement.get('/change-order/21'),
        jobManagement.get('/change-order/22'),
      ]);

      expect(refreshBodies).toHaveLength(1);
      expect(responses.map((r) => r.data)).toEqual([{ id: 20 }, { id: 21 }, { id: 22 }]);
      expect(seen.filter((auth) => auth === 'Bearer access-old')).toHaveLength(3);
      expect(seen.filter((auth) => auth === 'Bearer access-new')).toHaveLength(3);
      expect(seen).toHaveLength(6);
      if (lockRequest) {
        expect(lockRequest).toHaveBeenCalledTimes(1);
        expect(lockRequest).toHaveBeenCalledWith('coc-auth-refresh', expect.any(Function));
      }
    });
  });

  it('token changed by another tab before the 401: retries with it and does not refresh', async () => {
    const { jobManagement } = await load();
    signIn('access-old', 'refresh-1');
    const seen = protectedChangeOrder('access-other-tab', (auth) => {
      // Another tab refreshes while this request is in flight.
      if (auth === 'Bearer access-old') localStorage.setItem('auth_token', 'access-other-tab');
    });
    const refreshBodies = refreshSucceeds();

    const response = await jobManagement.get('/change-order/20');

    expect(response.status).toBe(200);
    expect(refreshBodies).toHaveLength(0);
    expect(seen).toEqual(['Bearer access-old', 'Bearer access-other-tab']);
    expect(localStorage.getItem('refresh_token')).toBe('refresh-1');
  });

  it('refresh rejected (401 "Refresh token revoked"): session-ending once, tokens removed, request rejected', async () => {
    const { jobManagement, onSessionEnding, getLastEndReason, ApiError, SessionEndedError } =
      await load();
    signIn('access-old', 'refresh-used');
    protectedChangeOrder(null);
    let refreshCalls = 0;
    server.use(
      http.post(REFRESH, () => {
        refreshCalls += 1;
        return HttpResponse.text('Refresh token revoked', { status: 401 });
      }),
    );
    const ending = watchSessionEnding(onSessionEnding);

    const error = await jobManagement.get('/change-order/20').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as InstanceType<typeof ApiError>).cause).toBeInstanceOf(SessionEndedError);
    expect(refreshCalls).toBe(1);
    expect(ending).toHaveBeenCalledTimes(1);
    expect(ending).toHaveBeenCalledWith('refresh-failed');
    expect(getLastEndReason()).toBe('refresh-failed');
    expect(localStorage.getItem('auth_token')).toBeNull();
    expect(localStorage.getItem('refresh_token')).toBeNull();
  });

  it('refresh rejected for three concurrent requests: one refresh and one session-ending', async () => {
    const { jobManagement, onSessionEnding, ApiError } = await load();
    signIn('access-old', 'refresh-used');
    protectedChangeOrder(null);
    let refreshCalls = 0;
    server.use(
      http.post(REFRESH, async () => {
        refreshCalls += 1;
        await delay(50);
        return HttpResponse.text('Refresh token revoked', { status: 401 });
      }),
    );
    const ending = watchSessionEnding(onSessionEnding);

    const results = await Promise.allSettled([
      jobManagement.get('/change-order/20'),
      jobManagement.get('/change-order/21'),
      jobManagement.get('/change-order/22'),
    ]);

    expect(results.map((r) => r.status)).toEqual(['rejected', 'rejected', 'rejected']);
    for (const result of results) {
      expect((result as PromiseRejectedResult).reason).toBeInstanceOf(ApiError);
    }
    expect(refreshCalls).toBe(1);
    expect(ending).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('auth_token')).toBeNull();
  });

  it('refresh rejected but another app already rotated the token: retries with it and keeps the session', async () => {
    const { jobManagement, onSessionEnding } = await load();
    signIn('access-old', 'refresh-1');
    const seen = protectedChangeOrder('access-rotated-elsewhere');
    server.use(
      http.post(REFRESH, () => {
        // The other app used the same single-use refresh token first.
        localStorage.setItem('auth_token', 'access-rotated-elsewhere');
        localStorage.setItem('refresh_token', 'refresh-rotated-elsewhere');
        return HttpResponse.text('Refresh token revoked', { status: 401 });
      }),
    );
    const ending = watchSessionEnding(onSessionEnding);

    const response = await jobManagement.get('/change-order/20');

    expect(response.status).toBe(200);
    expect(seen).toEqual(['Bearer access-old', 'Bearer access-rotated-elsewhere']);
    expect(ending).not.toHaveBeenCalled();
    expect(localStorage.getItem('auth_token')).toBe('access-rotated-elsewhere');
    expect(localStorage.getItem('refresh_token')).toBe('refresh-rotated-elsewhere');
  });

  it('second 401 after the retry: ends the session without a second refresh', async () => {
    const { jobManagement, onSessionEnding, getLastEndReason, ApiError } = await load();
    signIn('access-old', 'refresh-1');
    const seen = protectedChangeOrder(null);
    const refreshBodies = refreshSucceeds('access-new', 'refresh-2');
    const ending = watchSessionEnding(onSessionEnding);

    const error = await jobManagement.get('/change-order/20').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as InstanceType<typeof ApiError>).status).toBe(401);
    expect(refreshBodies).toHaveLength(1);
    expect(seen).toEqual(['Bearer access-old', 'Bearer access-new']);
    expect(ending).toHaveBeenCalledTimes(1);
    expect(ending).toHaveBeenCalledWith('unauthorized');
    expect(getLastEndReason()).toBe('unauthorized');
    expect(localStorage.getItem('auth_token')).toBeNull();
    expect(localStorage.getItem('refresh_token')).toBeNull();
  });

  it('without refresh_token: no call to /api/auth/refresh and the session ends', async () => {
    const { jobManagement, onSessionEnding, getLastEndReason, ApiError, SessionEndedError } =
      await load();
    signIn('access-old', null);
    protectedChangeOrder(null);
    const refreshBodies = refreshSucceeds();
    const ending = watchSessionEnding(onSessionEnding);

    const error = await jobManagement.get('/change-order/20').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as InstanceType<typeof ApiError>).cause).toBeInstanceOf(SessionEndedError);
    expect(refreshBodies).toHaveLength(0);
    expect(ending).toHaveBeenCalledTimes(1);
    expect(ending).toHaveBeenCalledWith('no-refresh-token');
    expect(getLastEndReason()).toBe('no-refresh-token');
    expect(localStorage.getItem('auth_token')).toBeNull();
  });

  it('refresh fails with a network error: the session stays and the request is rejected', async () => {
    const { jobManagement, onSessionEnding, getLastEndReason, ApiError } = await load();
    signIn('access-old', 'refresh-1');
    protectedChangeOrder('access-new');
    server.use(http.post(REFRESH, () => HttpResponse.error()));
    const ending = watchSessionEnding(onSessionEnding);

    const error = await jobManagement.get('/change-order/20').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as InstanceType<typeof ApiError>).status).toBeNull();
    expect(ending).not.toHaveBeenCalled();
    expect(getLastEndReason()).toBeNull();
    expect(localStorage.getItem('auth_token')).toBe('access-old');
    expect(localStorage.getItem('refresh_token')).toBe('refresh-1');
  });

  it('refresh fails with a 5xx: the session stays and the request is rejected', async () => {
    const { jobManagement, onSessionEnding, ApiError } = await load();
    signIn('access-old', 'refresh-1');
    protectedChangeOrder('access-new');
    server.use(http.post(REFRESH, () => HttpResponse.text('Bad gateway', { status: 502 })));
    const ending = watchSessionEnding(onSessionEnding);

    const error = await jobManagement.get('/change-order/20').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(ending).not.toHaveBeenCalled();
    expect(localStorage.getItem('auth_token')).toBe('access-old');
    expect(localStorage.getItem('refresh_token')).toBe('refresh-1');
  });

  it('a 401 with an empty body and no content-type (real gateway) still triggers the refresh', async () => {
    const { jobManagement } = await load();
    signIn('access-old', 'refresh-1');
    server.use(
      http.get(CHANGE_ORDER, ({ request }) =>
        request.headers.get('authorization') === 'Bearer access-new'
          ? HttpResponse.json({ id: 20 })
          : new HttpResponse(null, { status: 401 }),
      ),
    );
    const refreshBodies = refreshSucceeds();

    const response = await jobManagement.get('/change-order/20');

    expect(refreshBodies).toHaveLength(1);
    expect(response.data).toEqual({ id: 20 });
  });

  it('a final 401 with an empty body is rejected with status 401 and the Axios message', async () => {
    const { jobManagement, ApiError } = await load();
    signIn('access-old', 'refresh-1');
    protectedChangeOrder(null);
    refreshSucceeds();

    const error = await jobManagement.get('/change-order/20').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as InstanceType<typeof ApiError>;
    expect(apiError.status).toBe(401);
    expect(apiError.message).toBe('Request failed with status code 401');
  });
});

describe('ApiError', () => {
  it('takes its message from a text/plain body', async () => {
    const { jobManagement, ApiError } = await load();
    signIn();
    server.use(
      http.get(CHANGE_ORDER, () =>
        HttpResponse.text('Change order 99 does not exist', { status: 404 }),
      ),
    );

    const error = await jobManagement.get('/change-order/99').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as InstanceType<typeof ApiError>;
    expect(apiError.message).toBe('Change order 99 does not exist');
    expect(apiError.status).toBe(404);
    expect(apiError.data).toBe('Change order 99 does not exist');
  });

  it('takes its message from the message of a JSON body', async () => {
    const { jobManagement, ApiError } = await load();
    signIn();
    const body = { status: 400, error: 'Bad Request', message: 'Quantity must be positive' };
    server.use(http.get(CHANGE_ORDER, () => HttpResponse.json(body, { status: 400 })));

    const error = await jobManagement.get('/change-order/20').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as InstanceType<typeof ApiError>;
    expect(apiError.message).toBe('Quantity must be positive');
    expect(apiError.status).toBe(400);
    expect(apiError.data).toEqual(body);
  });

  it("falls back to Axios' message when the body is empty", async () => {
    const { jobManagement, ApiError } = await load();
    signIn();
    server.use(http.get(CHANGE_ORDER, () => new HttpResponse(null, { status: 500 })));

    const error = await jobManagement.get('/change-order/20').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as InstanceType<typeof ApiError>;
    expect(apiError.message).toBe('Request failed with status code 500');
    expect(apiError.status).toBe(500);
  });

  it('has a null status when there is no response (network error)', async () => {
    const { jobManagement, ApiError, onSessionEnding } = await load();
    signIn();
    server.use(http.get(CHANGE_ORDER, () => HttpResponse.error()));
    const ending = watchSessionEnding(onSessionEnding);

    const error = await jobManagement.get('/change-order/20').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as InstanceType<typeof ApiError>).status).toBeNull();
    expect(ending).not.toHaveBeenCalled();
  });

  it('a non-401 error does not trigger the refresh', async () => {
    const { jobManagement } = await load();
    signIn();
    server.use(http.get(CHANGE_ORDER, () => HttpResponse.text('Forbidden', { status: 403 })));
    const refreshBodies = refreshSucceeds();

    await jobManagement.get('/change-order/20').catch(() => undefined);

    expect(refreshBodies).toHaveLength(0);
    expect(localStorage.getItem('auth_token')).toBe('access-old');
  });
});

describe('PDF as a Blob (16.1, D16)', () => {
  const PDF = '*/api/v2/job-management/reports/change-orders/:id/pdf';
  const pdfBytes = () => new TextEncoder().encode('%PDF-1.4\n%%EOF');

  it('a 200 with responseType "blob" resolves with the PDF as a Blob', async () => {
    const { jobManagement } = await load();
    signIn('access-1');
    server.use(
      http.get(PDF, () =>
        HttpResponse.arrayBuffer(pdfBytes().buffer, {
          headers: { 'Content-Type': 'application/pdf' },
        }),
      ),
    );

    const response = await jobManagement.get<Blob>('/reports/change-orders/20/pdf', {
      responseType: 'blob',
    });

    expect(response.status).toBe(200);
    expect(await response.data.text()).toBe('%PDF-1.4\n%%EOF');
  });

  it('a 404 with a JSON body and responseType "blob" rejects with an ApiError carrying the server message', async () => {
    const { jobManagement, ApiError } = await load();
    signIn();
    const body = {
      message: 'Change order not found with id: 1',
      timestamp: '2026-12-09T10:00:00Z',
      status: 404,
    };
    server.use(http.get(PDF, () => HttpResponse.json(body, { status: 404 })));

    const error = await jobManagement
      .get('/reports/change-orders/1/pdf', { responseType: 'blob' })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as InstanceType<typeof ApiError>;
    expect(apiError.message).toBe('Change order not found with id: 1');
    expect(apiError.status).toBe(404);
    expect(apiError.data).toEqual(body);
  });

  it('a 400 of the batch POST with a JSON body and responseType "blob" keeps the server message', async () => {
    const { jobManagement, ApiError } = await load();
    signIn();
    // The backend's "Validation failed" body for an empty array (D16).
    const body = {
      message: 'Validation failed',
      errors: [{ path: 'size', message: 'must have at least 1 element' }],
      timestamp: 'x',
      status: 400,
    };
    server.use(
      http.post('*/api/v2/job-management/reports/change-orders/pdf', () =>
        HttpResponse.json(body, { status: 400 }),
      ),
    );

    const error = await jobManagement
      .post('/reports/change-orders/pdf', [], { responseType: 'blob' })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as InstanceType<typeof ApiError>).message).toBe('Validation failed');
    expect((error as InstanceType<typeof ApiError>).status).toBe(400);
    expect((error as InstanceType<typeof ApiError>).data).toEqual(body);
  });

  it('a 500 with a text body and responseType "blob" rejects with that text as message and data', async () => {
    const { jobManagement, ApiError } = await load();
    signIn();
    server.use(http.get(PDF, () => HttpResponse.text('PDF generation failed', { status: 500 })));

    const error = await jobManagement
      .get('/reports/change-orders/20/pdf', { responseType: 'blob' })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as InstanceType<typeof ApiError>;
    expect(apiError.message).toBe('PDF generation failed');
    expect(apiError.status).toBe(500);
    expect(apiError.data).toBe('PDF generation failed');
  });

  it('a 500 with an empty body and responseType "blob" falls back to the Axios message', async () => {
    const { jobManagement, ApiError } = await load();
    signIn();
    server.use(http.get(PDF, () => new HttpResponse(null, { status: 500 })));

    const error = await jobManagement
      .get('/reports/change-orders/20/pdf', { responseType: 'blob' })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as InstanceType<typeof ApiError>).message).toBe(
      'Request failed with status code 500',
    );
  });

  it('401 → refresh → retry works the same with responseType "blob" and resolves with the PDF', async () => {
    const { jobManagement } = await load();
    signIn('access-old', 'refresh-1');
    const seen: Array<string | null> = [];
    server.use(
      http.get(PDF, ({ request }) => {
        const auth = request.headers.get('authorization');
        seen.push(auth);
        return auth === 'Bearer access-new'
          ? HttpResponse.arrayBuffer(pdfBytes().buffer, {
              headers: { 'Content-Type': 'application/pdf' },
            })
          : unauthorized();
      }),
    );
    const refreshBodies = refreshSucceeds('access-new', 'refresh-2');

    const response = await jobManagement.get<Blob>('/reports/change-orders/20/pdf', {
      responseType: 'blob',
    });

    expect(response.status).toBe(200);
    expect(await response.data.text()).toBe('%PDF-1.4\n%%EOF');
    expect(refreshBodies).toEqual([{ refreshToken: 'refresh-1' }]);
    expect(seen).toEqual(['Bearer access-old', 'Bearer access-new']);
    expect(localStorage.getItem('auth_token')).toBe('access-new');
    expect(localStorage.getItem('refresh_token')).toBe('refresh-2');
  });

  it('three blob requests expiring together share one refresh', async () => {
    const { jobManagement } = await load();
    signIn('access-old', 'refresh-1');
    server.use(
      http.get(PDF, ({ request }) =>
        request.headers.get('authorization') === 'Bearer access-new'
          ? HttpResponse.arrayBuffer(pdfBytes().buffer, {
              headers: { 'Content-Type': 'application/pdf' },
            })
          : unauthorized(),
      ),
    );
    const refreshBodies = refreshSucceeds('access-new', 'refresh-2');

    const responses = await Promise.all(
      [20, 21, 22].map((id) =>
        jobManagement.get<Blob>(`/reports/change-orders/${id}/pdf`, { responseType: 'blob' }),
      ),
    );

    expect(refreshBodies).toHaveLength(1);
    expect(responses.map((r) => r.status)).toEqual([200, 200, 200]);
  });

  it('refresh rejected with responseType "blob": session ends and the request rejects with ApiError', async () => {
    const { jobManagement, onSessionEnding, ApiError, SessionEndedError } = await load();
    signIn('access-old', 'refresh-used');
    server.use(
      http.get(PDF, () => unauthorized()),
      http.post(REFRESH, () => HttpResponse.text('Refresh token revoked', { status: 401 })),
    );
    const ending = watchSessionEnding(onSessionEnding);

    const error = await jobManagement
      .get('/reports/change-orders/20/pdf', { responseType: 'blob' })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as InstanceType<typeof ApiError>).cause).toBeInstanceOf(SessionEndedError);
    expect(ending).toHaveBeenCalledWith('refresh-failed');
    expect(localStorage.getItem('auth_token')).toBeNull();
  });

  it('a 404 after the refresh retry keeps the server message', async () => {
    const { jobManagement, ApiError } = await load();
    signIn('access-old', 'refresh-1');
    server.use(
      http.get(PDF, ({ request }) =>
        request.headers.get('authorization') === 'Bearer access-new'
          ? HttpResponse.json(
              { message: 'Change order not found with id: 999', timestamp: 'x', status: 404 },
              { status: 404 },
            )
          : unauthorized(),
      ),
    );
    refreshSucceeds('access-new', 'refresh-2');

    const error = await jobManagement
      .get('/reports/change-orders/999/pdf', { responseType: 'blob' })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as InstanceType<typeof ApiError>).status).toBe(404);
    expect((error as InstanceType<typeof ApiError>).message).toBe(
      'Change order not found with id: 999',
    );
  });
});

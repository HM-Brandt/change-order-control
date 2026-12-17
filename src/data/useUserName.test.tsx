import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import type { ReactNode } from 'react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { tokenStore } from '@/auth/tokenStore';
import { apiUrls } from '@/mocks';
import { mockAccessToken, mockCredentials } from '@/mocks/fixtures/auth';
import { useUserName } from './useUserName';

// header-title-user-home 1.1 (spec session-auth "Cerrar sesión y usuario actual"): the header's
// name is `fullName` of GET /api/auth/me, `null` while it loads and the `sub` of the token when
// there is no name. Real token store, repository and HTTP client; MSW answers /me.

const MINUTE = 60_000;
const EMAIL = mockCredentials.email;

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterAll(() => server.close());

let queryClient: QueryClient;
beforeEach(() => {
  localStorage.clear();
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(() => {
  queryClient.clear();
  server.resetHandlers();
  localStorage.clear();
});

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

/** base64url of a JSON value, without padding. */
const segment = (value: unknown) =>
  btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const tokenFor = (claims: object) => `${segment({ alg: 'none' })}.${segment(claims)}.sig`;

/** Answers /me with `body` and counts the requests. */
function answerMe(body: object | null, status = 200) {
  const calls = { count: 0 };
  server.use(
    http.get(apiUrls.me, () => {
      calls.count += 1;
      return HttpResponse.json(body, { status });
    }),
  );
  return calls;
}

/** Renders the hook and records every value it returned. */
function renderUserName() {
  const values: (string | null)[] = [];
  const { result } = renderHook(
    () => {
      const name = useUserName();
      values.push(name);
      return name;
    },
    { wrapper },
  );
  return { result, values };
}

/** /me was answered, with data or with an error. */
async function meSettled(subject: string | null) {
  await waitFor(() =>
    expect(queryClient.getQueryState(['current-user', subject])?.status).toMatch(/success|error/),
  );
}

describe('useUserName (header-title-user-home 1.1)', () => {
  it('is null while /me is pending and then its fullName, never the email', async () => {
    tokenStore.setTokens({ token: mockAccessToken(1) });
    let answer = () => {};
    const answered = new Promise<void>((resolve) => {
      answer = resolve;
    });
    let requested = false;
    server.use(
      http.get(apiUrls.me, async () => {
        requested = true;
        await answered;
        return HttpResponse.json({ fullName: 'Glen Harper' });
      }),
    );
    const { result, values } = renderUserName();

    await waitFor(() => expect(requested).toBe(true));
    expect(result.current).toBeNull();

    answer();
    await waitFor(() => expect(result.current).toBe('Glen Harper'));
    expect(values).not.toContain(EMAIL);
  });

  it('trims the fullName', async () => {
    tokenStore.setTokens({ token: mockAccessToken(1) });
    answerMe({ fullName: '  Glen Harper \n' });
    const { result } = renderUserName();

    await waitFor(() => expect(result.current).toBe('Glen Harper'));
  });

  it.each([
    ['null', { fullName: null }],
    ['empty', { fullName: '' }],
    ['only spaces', { fullName: '   ' }],
    ['missing', { roles: [{ name: 'ROLE_ADMIN' }] }],
  ])('with fullName %s gives the `sub` of the token', async (_case, body) => {
    tokenStore.setTokens({ token: mockAccessToken(1) });
    answerMe(body);
    const { result } = renderUserName();

    await waitFor(() => expect(result.current).toBe(EMAIL));
  });

  it('when /me fails gives the `sub` of the token', async () => {
    tokenStore.setTokens({ token: mockAccessToken(1) });
    answerMe({ message: 'Server error', status: 500 }, 500);
    const { result } = renderUserName();

    await waitFor(() => expect(result.current).toBe(EMAIL));
    expect(queryClient.getQueryState(['current-user', EMAIL])?.status).toBe('error');
  });

  it.each([
    ['is not a JWT', 'test-token'],
    ['has no `sub`', tokenFor({ roles: ['ADMIN'] })],
  ])('without a name and with a token that %s gives null', async (_case, token) => {
    tokenStore.setTokens({ token });
    answerMe({ fullName: null });
    const { result } = renderUserName();

    await meSettled(null);
    expect(result.current).toBeNull();
  });

  it('a token without `sub` still shows the fullName', async () => {
    tokenStore.setTokens({ token: 'test-token' });
    answerMe({ fullName: 'Glen Harper' });
    const { result } = renderUserName();

    await waitFor(() => expect(result.current).toBe('Glen Harper'));
  });

  it('another user signing in asks /me again and does not keep the previous name', async () => {
    const names: Record<string, string> = {
      'glen@example.com': 'Glen Harper',
      'dana@example.com': 'Dana Whitfield',
    };
    const seen: string[] = [];
    server.use(
      http.get(apiUrls.me, ({ request }) => {
        const payload = request.headers.get('Authorization')?.split('.')[1] ?? '';
        const { sub } = JSON.parse(atob(payload)) as { sub: string };
        seen.push(sub);
        return HttpResponse.json({ fullName: names[sub] });
      }),
    );
    tokenStore.setTokens({ token: tokenFor({ sub: 'glen@example.com' }) });
    const { result } = renderUserName();
    await waitFor(() => expect(result.current).toBe('Glen Harper'));

    act(() => tokenStore.setTokens({ token: tokenFor({ sub: 'dana@example.com' }) }));

    expect(result.current).toBeNull();
    await waitFor(() => expect(result.current).toBe('Dana Whitfield'));
    expect(seen).toEqual(['glen@example.com', 'dana@example.com']);
  });

  it('a token refresh with the same `sub` keeps the name and does not ask /me again', async () => {
    tokenStore.setTokens({ token: mockAccessToken(1) });
    const calls = answerMe({ fullName: 'Glen Harper' });
    const { result, values } = renderUserName();
    await waitFor(() => expect(result.current).toBe('Glen Harper'));
    const before = values.length;

    act(() => tokenStore.setTokens({ token: mockAccessToken(2) }));

    expect(tokenStore.getAccessToken()).toMatch(/mock-signature-2$/);
    expect(result.current).toBe('Glen Harper');
    expect(values.slice(before)).not.toContain(null);
    expect(queryClient.isFetching()).toBe(0);
    expect(calls.count).toBe(1);
  });

  it('keeps the answer fresh for 30 min', async () => {
    tokenStore.setTokens({ token: mockAccessToken(1) });
    answerMe({ fullName: 'Glen Harper' });
    const { result } = renderUserName();
    await waitFor(() => expect(result.current).toBe('Glen Harper'));

    const query = queryClient.getQueryCache().find({ queryKey: ['current-user', EMAIL] });
    expect(query?.observers[0]?.options.staleTime).toBe(30 * MINUTE);
  });
});

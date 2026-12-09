import { QueryClient } from '@tanstack/react-query';
import { isRetryable } from '@/data/retry';

/** Per-query staleTime (D3) is set by each data hook. */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // One retry, and none for errors that would fail the same way again (4xx, ended session).
        retry: (failureCount, error) => failureCount < 1 && isRetryable(error),
        refetchOnWindowFocus: false,
      },
    },
  });
}

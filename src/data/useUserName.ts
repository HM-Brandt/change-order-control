import { useQuery } from '@tanstack/react-query';
// Direct import (not the barrel): AppShell uses this hook at startup and the barrel brings in Axios.
import { useCurrentUser } from '@/auth/useSession';
import { queryKeys } from './queryKeys';

const STALE_TIME = 30 * 60_000;

/**
 * Name of the signed-in user for the header: `fullName` of `/api/auth/me`, or the `sub` of the
 * access token when the request fails or brings no name. `null` while it loads, so the email never
 * shows for an instant before the name.
 */
export function useUserName(): string | null {
  const subject = useCurrentUser();
  const { data, isPending } = useQuery({
    queryKey: queryKeys.currentUser(subject),
    // Loaded on demand: the repositories bring in Axios, which stays out of the startup bundle.
    queryFn: async () => (await import('./repositories')).getCurrentUser(),
    staleTime: STALE_TIME,
  });

  if (isPending) return null;
  return data?.fullName?.trim() || subject;
}

import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useQueryClient } from '@tanstack/react-query';
import { Outlet } from 'react-router';
// Direct imports (not the barrel): the barrel brings in authApi and Axios at startup.
import { startSessionSync } from '@/auth/session';
import { useSession } from '@/auth/useSession';
import { en } from '@/i18n/en';
import { env } from '@/lib/env';

// `import.meta.env.DEV` is `false` in the production build, so the page and its chunk are dropped.
const DevLoginPage = import.meta.env.DEV
  ? lazy(async () => ({ default: (await import('@/pages/DevLoginPage')).DevLoginPage }))
  : null;

function CenteredStatus({ children }: { children: ReactNode }) {
  return (
    <Stack spacing={2} sx={{ minHeight: '100vh', alignItems: 'center', justifyContent: 'center' }}>
      {children}
    </Stack>
  );
}

/** Route layout: shows the app with a token; without one, the dev sign-in page or the login redirect. */
export function AuthGate() {
  const { status, endReason } = useSession();
  const queryClient = useQueryClient();
  const authenticated = status === 'authenticated';
  const redirectToLogin = !authenticated && !import.meta.env.DEV && Boolean(env.loginUrl);

  useEffect(() => startSessionSync(), []);

  useEffect(() => {
    // Drop the previous session's data so the next user never sees it.
    if (!authenticated) queryClient.clear();
  }, [authenticated, queryClient]);

  useEffect(() => {
    if (redirectToLogin) window.location.assign(env.loginUrl);
  }, [redirectToLogin]);

  if (authenticated) return <Outlet />;

  if (import.meta.env.DEV && DevLoginPage) {
    return (
      <Suspense
        fallback={
          <CenteredStatus>
            <CircularProgress />
          </CenteredStatus>
        }
      >
        <DevLoginPage endReason={endReason} />
      </Suspense>
    );
  }

  if (!env.loginUrl) {
    return (
      <CenteredStatus>
        <Typography role="alert">{en.session.noLoginUrl}</Typography>
      </CenteredStatus>
    );
  }

  return (
    <CenteredStatus>
      <CircularProgress aria-label={en.session.redirecting} />
      <Typography role="status">{en.session.redirecting}</Typography>
    </CenteredStatus>
  );
}

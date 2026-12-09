import { lazy, Suspense, useState, type ReactNode } from 'react';
// Direct imports (not the barrels): the auth barrel brings in authApi and Axios, and the layouts
// barrel would bring the rest of the layouts into the startup bundle.
import { signOut } from '@/auth/session';
import { useCurrentUser } from '@/auth/useSession';
import { AppLayout } from '@/components/layouts/AppLayout';
import { en } from '@/i18n/en';
import { hasUnsavedChanges } from '@/lib/unsavedChanges';

// Lazy: MUI's Dialog is only needed when signing out with unsaved changes, so it stays out of the
// startup bundle.
const ConfirmDialog = lazy(async () => ({
  default: (await import('@/components/molecules/ConfirmDialog')).ConfirmDialog,
}));

export interface AppShellProps {
  /** Passed as is to AppLayout (in dev: the "Mock costs" chip). */
  headerActions?: ReactNode;
}

/**
 * Signed-in frame: AppLayout with the current user and "Sign out". With unsaved cost changes,
 * "Sign out" asks first; ending the session keeps those changes as a draft (D11).
 */
export function AppShell({ headerActions }: AppShellProps) {
  const userName = useCurrentUser();
  const [confirmOpen, setConfirmOpen] = useState(false);
  // Mounted from the first request on and kept mounted, so the closing animation can run.
  const [dialogRequested, setDialogRequested] = useState(false);

  const handleSignOut = () => {
    if (hasUnsavedChanges()) {
      setDialogRequested(true);
      setConfirmOpen(true);
    } else {
      signOut();
    }
  };

  const text = en.session.signOutConfirm;

  return (
    <>
      <AppLayout headerActions={headerActions} userName={userName} onSignOut={handleSignOut} />
      {dialogRequested && (
        <Suspense fallback={null}>
          <ConfirmDialog
            open={confirmOpen}
            title={text.title}
            message={text.message}
            confirmLabel={text.confirm}
            cancelLabel={text.cancel}
            destructive
            onConfirm={() => {
              setConfirmOpen(false);
              signOut();
            }}
            onCancel={() => setConfirmOpen(false)}
          />
        </Suspense>
      )}
    </>
  );
}

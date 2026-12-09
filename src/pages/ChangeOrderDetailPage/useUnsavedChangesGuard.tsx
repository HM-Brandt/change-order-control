import { useEffect, type ReactNode } from 'react';
import { useBlocker } from 'react-router';
import { ConfirmDialog } from '@/components/molecules';
import { en } from '@/i18n/en';
import { registerUnsavedChanges } from '@/lib/unsavedChanges';

export interface UnsavedChangesGuardOptions {
  /** There are unsaved changes to protect. */
  when: boolean;
  /** Runs when the user confirms "Leave without saving", before the navigation proceeds. */
  onLeave: () => void;
}

/**
 * Asks before leaving the page with unsaved changes (11.5): in-app navigations to another path
 * (including "Back to jobs" and the browser's back button) open the returned ConfirmDialog, and
 * closing or reloading the tab shows the browser's own prompt.
 */
export function useUnsavedChangesGuard({ when, onLeave }: UnsavedChangesGuardOptions): ReactNode {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      when && currentLocation.pathname !== nextLocation.pathname,
  );

  // Lets "Sign out" in the header ask first (14.3). `when` turns false once the session ends.
  useEffect(() => (when ? registerUnsavedChanges() : undefined), [when]);

  useEffect(() => {
    if (!when) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // Older browsers only show the prompt when returnValue is set.
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [when]);

  return (
    <ConfirmDialog
      open={blocker.state === 'blocked'}
      title={en.costs.leave.title}
      message={en.costs.leave.message}
      confirmLabel={en.costs.leave.confirm}
      cancelLabel={en.costs.leave.cancel}
      destructive
      onConfirm={() => {
        if (blocker.state !== 'blocked') return;
        onLeave();
        blocker.proceed();
      }}
      onCancel={() => {
        if (blocker.state === 'blocked') blocker.reset();
      }}
    />
  );
}

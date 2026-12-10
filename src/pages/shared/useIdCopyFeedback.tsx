import { useCallback, useState, type ReactNode } from 'react';
import Snackbar from '@mui/material/Snackbar';
import { en } from '@/i18n/en';

interface SnackbarState {
  open: boolean;
  message: string;
  /** Changes on every copy, so a new copy restarts the auto-hide timer. */
  key: number;
}

export interface IdCopyFeedback {
  onIdCopied: () => void;
  onIdCopyError: () => void;
  /** Render it once in the page, in every state. */
  snackbar: ReactNode;
}

/** The "ID copied" / "Couldn't copy the ID" snackbar shared by the list and the detail pages. */
export function useIdCopyFeedback(): IdCopyFeedback {
  const [state, setState] = useState<SnackbarState>({ open: false, message: '', key: 0 });

  const show = useCallback((message: string) => {
    setState((prev) => ({ open: true, message, key: prev.key + 1 }));
  }, []);
  const onIdCopied = useCallback(() => show(en.common.idCopied), [show]);
  const onIdCopyError = useCallback(() => show(en.common.idCopyFailed), [show]);

  const snackbar = (
    <Snackbar
      // Prefixed: pages render this next to other snackbars whose counters also start at 0.
      key={`copy-${state.key}`}
      open={state.open}
      message={state.message}
      autoHideDuration={3000}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      onClose={(_event, reason) => {
        if (reason === 'clickaway') return;
        setState((prev) => ({ ...prev, open: false }));
      }}
    />
  );

  return { onIdCopied, onIdCopyError, snackbar };
}

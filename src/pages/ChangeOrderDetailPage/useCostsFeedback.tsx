import { useCallback, useState, type ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Snackbar from '@mui/material/Snackbar';

export type CostsFeedbackSeverity = 'success' | 'error';

interface SnackbarState {
  open: boolean;
  message: string;
  severity: CostsFeedbackSeverity;
  /** Changes on every message, so a new one restarts the auto-hide timer. */
  key: number;
}

export interface CostsFeedback {
  show: (message: string, severity: CostsFeedbackSeverity) => void;
  /** Render it once, next to the form. */
  snackbar: ReactNode;
}

/**
 * Snackbar of the costs form. `success` hides itself after 3 s; `error` stays until it is closed,
 * so a failed save is not missed.
 */
export function useCostsFeedback(): CostsFeedback {
  const [state, setState] = useState<SnackbarState>({
    open: false,
    message: '',
    severity: 'success',
    key: 0,
  });

  const show = useCallback((message: string, severity: CostsFeedbackSeverity) => {
    setState((prev) => ({ open: true, message, severity, key: prev.key + 1 }));
  }, []);
  const close = useCallback(() => setState((prev) => ({ ...prev, open: false })), []);

  const isError = state.severity === 'error';
  const snackbar = (
    <Snackbar
      key={state.key}
      open={state.open}
      message={isError ? undefined : state.message}
      autoHideDuration={isError ? null : 3000}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      onClose={(_event, reason) => {
        if (reason === 'clickaway') return;
        close();
      }}
    >
      {isError ? (
        <Alert severity="error" role="alert" onClose={close}>
          {state.message}
        </Alert>
      ) : undefined}
    </Snackbar>
  );

  return { show, snackbar };
}

import { useCallback, useRef, useState, type ReactNode } from 'react';
import Alert, { type AlertColor } from '@mui/material/Alert';
import Snackbar from '@mui/material/Snackbar';
import Typography from '@mui/material/Typography';
import { ApiError } from '@/api';
import { usePrintChangeOrders } from '@/data';
import { en } from '@/i18n/en';
import type { PdfReportItem } from '@/types';

/** How long the `blob:` URL lives: the new tab has loaded it long before. */
const REVOKE_AFTER_MS = 60_000;

interface SnackbarState {
  open: boolean;
  message: string;
  detail: string;
  severity: AlertColor;
  /** Changes on every message, so a new one replaces the previous snackbar. */
  key: number;
}

export interface PrintPdf {
  /** Call it straight from the click (or the confirm click): the tab opens in that same gesture. */
  print: (items: PdfReportItem[]) => void;
  /** A PDF is being generated; `print` does nothing meanwhile. */
  printing: boolean;
  /** Render it once in the page, in every state. */
  snackbar: ReactNode;
}

/** The new tab shows "Preparing PDF…" until the PDF arrives. Cosmetic, so it never throws. */
function showPreparing(win: Window): void {
  try {
    win.document.title = en.print.preparing;
    win.document.body.textContent = en.print.preparing;
  } catch {
    // A tab we cannot write to still gets the PDF.
  }
}

/**
 * Opens the PDF of one or more change orders in a new tab (D16). The tab opens synchronously in
 * the click, so the pop-up blocker lets it through, and goes to the PDF's `blob:` URL when it
 * arrives. A blocked tab sends no request; a failed request closes the tab. Both show a snackbar.
 */
export function usePrintPdf(): PrintPdf {
  const { mutateAsync, isPending } = usePrintChangeOrders();
  // isPending only updates on the next render: the ref also stops a double click in the same tick.
  const busyRef = useRef(false);
  const [state, setState] = useState<SnackbarState>({
    open: false,
    message: '',
    detail: '',
    severity: 'error',
    key: 0,
  });

  const show = useCallback((message: string, severity: AlertColor, detail = '') => {
    setState((prev) => ({ open: true, message, detail, severity, key: prev.key + 1 }));
  }, []);
  const close = useCallback(() => setState((prev) => ({ ...prev, open: false })), []);

  const print = useCallback(
    (items: PdfReportItem[]) => {
      if (busyRef.current || items.length === 0) return;

      const win = window.open('', '_blank');
      if (!win) {
        show(en.print.popupBlocked, 'warning');
        return;
      }
      showPreparing(win);

      busyRef.current = true;
      mutateAsync(items)
        .then(
          (blob) => {
            const url = URL.createObjectURL(blob);
            if (win.closed) {
              URL.revokeObjectURL(url);
              return;
            }
            win.location.href = url;
            setTimeout(() => URL.revokeObjectURL(url), REVOKE_AFTER_MS);
          },
          (error: unknown) => {
            win.close();
            show(en.print.failed, 'error', error instanceof ApiError ? error.message : '');
          },
        )
        .finally(() => {
          busyRef.current = false;
        });
    },
    [mutateAsync, show],
  );

  const snackbar = (
    <Snackbar
      // Prefixed: pages render this next to other snackbars whose counters also start at 0.
      key={`print-${state.key}`}
      open={state.open}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      onClose={(_event, reason) => {
        if (reason === 'clickaway') return;
        close();
      }}
    >
      <Alert severity={state.severity} role="alert" onClose={close}>
        {state.message}
        {state.detail && (
          <Typography component="span" variant="body2" sx={{ display: 'block' }}>
            {state.detail}
          </Typography>
        )}
      </Alert>
    </Snackbar>
  );

  return { print, printing: isPending, snackbar };
}

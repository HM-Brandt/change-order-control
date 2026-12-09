import { useState } from 'react';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import Box from '@mui/material/Box';
import { IconActionButton, MaskedText } from '@/components/atoms';
import { en } from '@/i18n/en';

export interface IdFieldProps {
  value: string | number;
  /** `true` (default): starts hidden with a show/hide button (list). `false`: always visible (detail). */
  revealable?: boolean;
  /** Called after the ID reaches the clipboard; the page shows the snackbar. */
  onCopied?: () => void;
  onCopyError?: (error: unknown) => void;
}

export function IdField({ value, revealable = true, onCopied, onCopyError }: IdFieldProps) {
  // One state per instance: revealing one ID never reveals the others.
  const [revealed, setRevealed] = useState(false);
  const visible = !revealable || revealed;

  const copy = async () => {
    try {
      if (!navigator.clipboard) throw new Error('Clipboard API unavailable');
      // The real ID is copied even while it is masked.
      await navigator.clipboard.writeText(String(value));
    } catch (error) {
      onCopyError?.(error);
      return;
    }
    onCopied?.();
  };

  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.25 }}>
      <MaskedText value={value} revealed={visible} />
      {revealable && (
        <IconActionButton
          label={revealed ? en.common.hideId : en.common.showId}
          icon={
            revealed ? (
              <VisibilityOffOutlined fontSize="small" />
            ) : (
              <VisibilityOutlined fontSize="small" />
            )
          }
          size="small"
          onClick={() => setRevealed((current) => !current)}
        />
      )}
      <IconActionButton
        label={en.common.copyId}
        icon={<ContentCopyOutlined fontSize="small" />}
        size="small"
        onClick={() => void copy()}
      />
    </Box>
  );
}

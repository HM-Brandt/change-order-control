import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import { en } from '@/i18n/en';

export interface LoadingIndicatorProps {
  /** Accessible name; `en.common.loading` by default. */
  label?: string;
  /** `'medium'` by default. */
  size?: 'small' | 'medium';
  /** Shows the label next to the spinner. */
  showLabel?: boolean;
}

const SIZE_PX = { small: 20, medium: 40 } as const;

export function LoadingIndicator({
  label = en.common.loading,
  size = 'medium',
  showLabel = false,
}: LoadingIndicatorProps) {
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
      <CircularProgress size={SIZE_PX[size]} aria-label={label} />
      {showLabel && (
        // The progressbar already carries the label for screen readers.
        <Typography component="span" variant="body2" color="textSecondary" aria-hidden="true">
          {label}
        </Typography>
      )}
    </Box>
  );
}

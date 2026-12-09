import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { en } from '@/i18n/en';

export interface LabeledValueProps {
  label: string;
  /** The value; `null`, `undefined` or `''` shows `en.common.emptyValue`. */
  children?: ReactNode;
  /** `'column'` (default): label above the value. `'row'`: label beside it. */
  direction?: 'column' | 'row';
}

/** Renders a `<dt>` / `<dd>` pair: the organism must place it inside a `<dl>`. */
export function LabeledValue({ label, children, direction = 'column' }: LabeledValueProps) {
  const isEmpty = children === null || children === undefined || children === '';
  return (
    <Box
      sx={[
        { display: 'flex', flexDirection: 'column', gap: 0.25, minWidth: 0 },
        direction === 'row' && { flexDirection: 'row', alignItems: 'baseline', gap: 1.5 },
      ]}
    >
      <Typography
        component="dt"
        variant="caption"
        color="textSecondary"
        sx={{ fontWeight: 600, textTransform: 'none' }}
      >
        {label}
      </Typography>
      <Typography
        component="dd"
        variant="body2"
        sx={{ m: 0, minWidth: 0, overflowWrap: 'anywhere' }}
      >
        {isEmpty ? en.common.emptyValue : children}
      </Typography>
    </Box>
  );
}

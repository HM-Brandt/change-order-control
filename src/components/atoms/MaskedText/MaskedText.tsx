import Box from '@mui/material/Box';
import Typography, { type TypographyProps } from '@mui/material/Typography';
import { en } from '@/i18n/en';

export interface MaskedTextProps {
  value: string | number;
  revealed: boolean;
  variant?: TypographyProps['variant'];
  color?: TypographyProps['color'];
}

const MASK = '••••';

// Local copy of the usual visually-hidden pattern, to avoid adding @mui/utils as a dependency.
const visuallyHidden = {
  border: 0,
  clip: 'rect(0 0 0 0)',
  height: '1px',
  margin: '-1px',
  overflow: 'hidden',
  padding: 0,
  position: 'absolute',
  whiteSpace: 'nowrap',
  width: '1px',
} as const;

export function MaskedText({ value, revealed, variant = 'inherit', color }: MaskedTextProps) {
  return (
    <Typography component="span" variant={variant} color={color}>
      {revealed ? (
        String(value)
      ) : (
        // The hidden value is never rendered, not even in attributes.
        <>
          <span aria-hidden="true">{MASK}</span>
          <Box component="span" sx={visuallyHidden}>
            {en.common.hiddenValue}
          </Box>
        </>
      )}
    </Typography>
  );
}

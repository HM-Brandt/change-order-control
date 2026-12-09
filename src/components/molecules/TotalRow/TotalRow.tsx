import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { MoneyText } from '@/components/atoms';
import type { MoneyInput } from '@/lib/money';

export interface TotalRowProps {
  /** E.g. "Subtotal" or "Order total". */
  label: string;
  value: MoneyInput;
  /** `'subtotal'` by default. */
  emphasis?: 'subtotal' | 'total';
}

export function TotalRow({ label, value, emphasis = 'subtotal' }: TotalRowProps) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'baseline', gap: 2 }}>
      <Typography component="span" variant="body2" color="textSecondary">
        {label}
      </Typography>
      <MoneyText value={value} variant={emphasis === 'total' ? 'h4' : 'body1'} strong />
    </Box>
  );
}

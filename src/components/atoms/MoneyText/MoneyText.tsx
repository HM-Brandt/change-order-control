import Typography, { type TypographyProps } from '@mui/material/Typography';
import { formatUSD, type MoneyInput } from '@/lib/money';

export interface MoneyTextProps {
  value: MoneyInput;
  variant?: TypographyProps['variant'];
  color?: TypographyProps['color'];
  /** Display face at weight 600, for subtotals and totals. */
  strong?: boolean;
}

export function MoneyText({ value, variant = 'inherit', color, strong = false }: MoneyTextProps) {
  return (
    <Typography
      component="span"
      variant={variant}
      color={color}
      sx={[
        { whiteSpace: 'nowrap' },
        strong && { fontFamily: (theme) => theme.typography.h1.fontFamily, fontWeight: 600 },
      ]}
    >
      {formatUSD(value)}
    </Typography>
  );
}

import Typography, { type TypographyProps } from '@mui/material/Typography';
import { en } from '@/i18n/en';
import { formatDate, formatDateTime } from '@/lib/format';

export interface DateTextProps {
  /** `'YYYY-MM-DD'` or `'YYYY-MM-DDTHH:mm:ss'`, no time zone. */
  value: string | null | undefined;
  variant?: TypographyProps['variant'];
  color?: TypographyProps['color'];
  /** Also shows the time (`05/21/2026 4:42 PM`); a value without time shows "—". */
  withTime?: boolean;
}

export function DateText({ value, variant = 'inherit', color, withTime = false }: DateTextProps) {
  const formatted = withTime ? formatDateTime(value) : formatDate(value);
  if (!formatted || !value) {
    return (
      <Typography component="span" variant={variant} color={color}>
        {en.common.emptyValue}
      </Typography>
    );
  }
  return (
    <Typography
      component="time"
      dateTime={withTime ? value.slice(0, 19) : value.slice(0, 10)}
      variant={variant}
      color={color}
    >
      {formatted}
    </Typography>
  );
}

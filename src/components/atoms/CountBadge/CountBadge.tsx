import Chip from '@mui/material/Chip';

export interface CountBadgeProps {
  count: number;
  /** Text shown while `count > 0`, e.g. "2 pending costs". */
  label: string;
  /** Text shown when `count` is 0, e.g. "All costed"; without it nothing renders. */
  zeroLabel?: string;
}

/** Orange plate only while there is pending work. */
export function CountBadge({ count, label, zeroLabel }: CountBadgeProps) {
  if (count > 0) {
    return <Chip data-tone="pending" color="warning" size="small" label={label} />;
  }
  if (!zeroLabel) return null;
  return (
    <Chip
      data-tone="done"
      variant="outlined"
      size="small"
      label={zeroLabel}
      sx={{ borderColor: 'divider', color: 'text.secondary' }}
    />
  );
}

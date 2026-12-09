import Chip from '@mui/material/Chip';
import { en } from '@/i18n/en';
import { toSentenceCase } from '@/lib/format';
import type { ChangeOrderStatus } from '@/types';

export interface StatusChipProps {
  status: ChangeOrderStatus;
  size?: 'small' | 'medium';
}

function statusLabel(status: ChangeOrderStatus): string {
  // The status union is open to other strings; hasOwn keeps keys like 'constructor' out.
  return Object.hasOwn(en.status, status)
    ? en.status[status as keyof typeof en.status]
    : toSentenceCase(status);
}

export function StatusChip({ status, size = 'small' }: StatusChipProps) {
  const label = statusLabel(status);
  if (status === 'FINALIZED') {
    return (
      <Chip
        data-status={status}
        label={label}
        size={size}
        sx={{ bgcolor: 'success.light', color: 'success.dark' }}
      />
    );
  }
  // DRAFT and any unknown status stay neutral: green is only for FINALIZED.
  return (
    <Chip
      data-status={status}
      label={label}
      size={size}
      variant="outlined"
      sx={{ bgcolor: 'background.default', borderColor: 'divider', color: 'text.secondary' }}
    />
  );
}

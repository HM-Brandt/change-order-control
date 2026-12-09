import type { ReactNode } from 'react';
import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined';
import InboxOutlined from '@mui/icons-material/InboxOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { en } from '@/i18n/en';

export interface StateMessageProps {
  tone: 'error' | 'empty';
  /** E.g. "Couldn't load reports for this job." or "No matching jobs". */
  title: string;
  description?: string;
  /** In `error`, `en.common.retry` by default. */
  actionLabel?: string;
  /** Without it there is no button. */
  onAction?: () => void;
  /** `ErrorOutlineOutlined` (error) or `InboxOutlined` (empty) by default. */
  icon?: ReactNode;
}

export function StateMessage({
  tone,
  title,
  description,
  actionLabel,
  onAction,
  icon,
}: StateMessageProps) {
  const isError = tone === 'error';
  const defaultIcon = isError ? (
    <ErrorOutlineOutlined fontSize="small" />
  ) : (
    <InboxOutlined fontSize="small" />
  );
  const label = actionLabel ?? (isError ? en.common.retry : undefined);

  return (
    <Box
      role={isError ? 'alert' : 'status'}
      data-tone={tone}
      sx={[
        {
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 1.5,
          px: 2,
          py: 1.5,
          borderRadius: 1,
        },
        isError
          ? { bgcolor: 'error.light', border: 1, borderColor: 'error.main' }
          : { border: '1px dashed', borderColor: 'divider', color: 'text.secondary' },
      ]}
    >
      <Box
        component="span"
        aria-hidden="true"
        sx={{ display: 'inline-flex', color: isError ? 'error.main' : 'text.secondary' }}
      >
        {icon ?? defaultIcon}
      </Box>
      <Box sx={{ flex: '1 1 200px', minWidth: 0 }}>
        <Typography
          variant="body2"
          sx={{ fontWeight: 600, color: isError ? 'text.primary' : 'text.secondary' }}
        >
          {title}
        </Typography>
        {description && (
          <Typography variant="body2" color="textSecondary">
            {description}
          </Typography>
        )}
      </Box>
      {onAction && label && (
        <Button size="small" variant="outlined" onClick={onAction}>
          {label}
        </Button>
      )}
    </Box>
  );
}

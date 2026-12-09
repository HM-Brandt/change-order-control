import type { ReactNode } from 'react';
import LockOutlined from '@mui/icons-material/LockOutlined';
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';

export interface ActionAlertAction {
  label: string;
  onClick: () => void;
  primary?: boolean;
}

export interface ActionAlertProps {
  /** `info`: read only (blue). `warning`: draft found (orange = unsaved changes). */
  severity: 'info' | 'warning';
  title: string;
  /** E.g. "Saved 11/30/2026 4:12 PM when your session ended." (built by the page). */
  description?: ReactNode;
  actions?: ActionAlertAction[];
  /** `LockOutlined` (info) or `WarningAmberOutlined` (warning) by default. */
  icon?: ReactNode;
}

export function ActionAlert({ severity, title, description, actions, icon }: ActionAlertProps) {
  const defaultIcon =
    severity === 'info' ? (
      <LockOutlined fontSize="inherit" />
    ) : (
      <WarningAmberOutlined fontSize="inherit" />
    );

  return (
    <Alert
      severity={severity}
      role={severity === 'info' ? 'status' : 'alert'}
      icon={icon ?? defaultIcon}
      action={
        actions && actions.length > 0 ? (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
            {actions.map((action) => (
              <Button
                key={action.label}
                size="small"
                variant={action.primary ? 'contained' : 'text'}
                color={action.primary ? 'primary' : 'inherit'}
                onClick={action.onClick}
              >
                {action.label}
              </Button>
            ))}
          </Box>
        ) : undefined
      }
      // Theme tints instead of the ones MUI derives from the severity color.
      sx={{
        bgcolor: `${severity}.light`,
        color: 'text.primary',
        border: 1,
        borderColor: `${severity}.main`,
        alignItems: 'center',
        // On narrow screens the actions wrap below the message instead of squeezing it.
        flexWrap: 'wrap',
        '& .MuiAlert-message': { flex: '1 1 220px', minWidth: 0 },
        '& .MuiAlert-icon': { color: `${severity}.main` },
        '& .MuiAlert-action': { pt: 0, mr: 0, ml: 'auto' },
        '& .MuiAlert-action .MuiButton-root': { whiteSpace: 'nowrap' },
      }}
    >
      <AlertTitle sx={{ mb: description ? 0.25 : 0, fontWeight: 600 }}>{title}</AlertTitle>
      {description && <Box sx={{ color: 'text.secondary' }}>{description}</Box>}
    </Alert>
  );
}

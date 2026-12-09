import { lazy, Suspense } from 'react';
import LogoutOutlined from '@mui/icons-material/LogoutOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { en } from '@/i18n/en';

// Only phones need the menu variant, so its chunk (MUI Menu, the atoms barrel) is not part of the
// startup bundle and is never downloaded on desktop.
const AccountMenu = lazy(async () => ({ default: (await import('./AccountMenu')).AccountMenu }));

export interface UserMenuProps {
  /** `sub` of the token; null = no name shown. */
  userName: string | null;
  onSignOut: () => void;
  /** `inline` ≥ md, `menu` < md (the organism decides, D15). */
  variant: 'inline' | 'menu';
}

export function UserMenu({ userName, onSignOut, variant }: UserMenuProps) {
  if (variant === 'menu') {
    return (
      // Same size as the icon button, so the header does not jump while the chunk loads.
      <Suspense fallback={<Box sx={{ width: 40, height: 40 }} />}>
        <AccountMenu userName={userName} onSignOut={onSignOut} />
      </Suspense>
    );
  }

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
      {userName && (
        <Typography
          component="span"
          variant="body2"
          color="textSecondary"
          noWrap
          title={userName}
          sx={{ maxWidth: 240 }}
        >
          {userName}
        </Typography>
      )}
      <Button
        variant="outlined"
        size="small"
        startIcon={<LogoutOutlined />}
        onClick={onSignOut}
        sx={{ flexShrink: 0 }}
      >
        {en.session.signOut}
      </Button>
    </Box>
  );
}

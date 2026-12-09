import type { ReactNode } from 'react';
import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Toolbar from '@mui/material/Toolbar';
// Direct imports (not the barrels): the header is in the startup bundle, the rest is not.
import { BrandLogo } from '@/components/atoms/BrandLogo';
import { UserMenu } from '@/components/molecules/UserMenu';
import { useIsDesktop } from '../useIsDesktop';

export interface AppHeaderProps {
  /** Right side, before the user (in dev: the "Mock costs" chip); set by AppLayout. */
  actions?: ReactNode;
  /** Shown next to "Sign out"; `null` or absent = no name. */
  userName?: string | null;
  /** Without it there is no user menu. */
  onSignOut?: () => void;
}

export function AppHeader({ actions, userName = null, onSignOut }: AppHeaderProps) {
  const isDesktop = useIsDesktop();
  const hasRightSide = Boolean(actions) || Boolean(onSignOut);

  return (
    <AppBar position="sticky">
      <Container maxWidth="lg">
        <Toolbar disableGutters sx={{ gap: 2 }}>
          {/* Not an h1: each page owns its h1. */}
          <Box sx={{ flexShrink: 0 }}>
            <BrandLogo />
          </Box>
          <Box sx={{ flexGrow: 1 }} />
          {hasRightSide && (
            // minWidth 0 lets a long user name take the ellipsis instead of widening the page.
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
              {actions}
              {onSignOut && (
                <UserMenu
                  userName={userName}
                  onSignOut={onSignOut}
                  variant={isDesktop ? 'inline' : 'menu'}
                />
              )}
            </Box>
          )}
        </Toolbar>
      </Container>
    </AppBar>
  );
}

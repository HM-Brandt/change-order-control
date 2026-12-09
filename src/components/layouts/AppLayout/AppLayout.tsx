import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import { Outlet } from 'react-router';
// Direct import (not the barrel) so the other organisms stay out of the startup bundle.
import { AppHeader } from '@/components/organisms/AppHeader';

export interface AppLayoutProps {
  /** Passed as is to the AppHeader `actions` (in dev: the "Mock costs" chip). */
  headerActions?: ReactNode;
  /** Passed as is to the AppHeader (`sub` of the token). */
  userName?: string | null;
  /** Passed as is to the AppHeader; without it there is no "Sign out". */
  onSignOut?: () => void;
  /** `<Outlet/>` by default. The catalog passes content directly: it cannot nest a router. */
  children?: ReactNode;
}

export function AppLayout({ headerActions, userName, onSignOut, children }: AppLayoutProps) {
  return (
    <Box sx={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <AppHeader actions={headerActions} userName={userName} onSignOut={onSignOut} />
      {/* Same maxWidth as the header so the content lines up with the logo. A flex column
          that grows lets CenteredLayout fill the height left under the header. */}
      <Container
        component="main"
        maxWidth="lg"
        sx={{ flex: 1, display: 'flex', flexDirection: 'column', py: { xs: 2, md: 3 } }}
      >
        {children ?? <Outlet />}
      </Container>
    </Box>
  );
}

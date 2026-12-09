import type { ReactNode } from 'react';
import Box from '@mui/material/Box';

export interface CenteredLayoutProps {
  children: ReactNode;
  /**
   * Fills the whole viewport, for screens without AppLayout around them (DevLoginPage). Without it,
   * it fills the height left under the AppLayout header.
   */
  fullViewport?: boolean;
}

export function CenteredLayout({ children, fullViewport = false }: CenteredLayoutProps) {
  return (
    <Box
      sx={[
        {
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          py: { xs: 4, md: 6 },
        },
        fullViewport && { minHeight: '100dvh', px: 2 },
      ]}
    >
      {/* The DevLoginForm width; a page-level StateMessage stays just as narrow. */}
      <Box sx={{ width: '100%', maxWidth: 400 }}>{children}</Box>
    </Box>
  );
}

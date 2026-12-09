import { useState, type ReactNode } from 'react';
import CssBaseline from '@mui/material/CssBaseline';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { createQueryClient } from './queryClient';
import { RouterLinkBehavior } from './RouterLinkBehavior';
import { theme } from './theme';

// Only the app's theme routes `Button href` through React Router; `theme` stays router-free, so
// component tests and catalog demos render it without a router.
const appTheme = createTheme(theme, {
  components: {
    MuiButtonBase: {
      defaultProps: { LinkComponent: RouterLinkBehavior },
    },
  },
});

interface ProvidersProps {
  children: ReactNode;
  /** Tests pass their own client to control caching and retries. */
  queryClient?: QueryClient;
}

export function Providers({ children, queryClient }: ProvidersProps) {
  const [defaultClient] = useState(createQueryClient);
  return (
    <ThemeProvider theme={appTheme}>
      <CssBaseline />
      <QueryClientProvider client={queryClient ?? defaultClient}>{children}</QueryClientProvider>
    </ThemeProvider>
  );
}

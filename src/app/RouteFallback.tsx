import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import { en } from '@/i18n/en';

/** Full-screen spinner while the first lazy page chunk loads (the router's hydrate fallback). */
export function RouteFallback() {
  return (
    <Stack sx={{ minHeight: '100vh', alignItems: 'center', justifyContent: 'center' }}>
      <CircularProgress aria-label={en.common.loading} />
    </Stack>
  );
}

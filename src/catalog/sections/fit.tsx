import type { ReactNode } from 'react';
import Box from '@mui/material/Box';

// Organisms pick `row` or `card` from the window width, but the catalog column is narrower than
// the page. This keeps a wide `row` layout scrolling inside its state instead of widening the page.
export const fit = (node: ReactNode) => (
  <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)' }}>
    <Box sx={{ overflowX: 'auto', position: 'relative' }}>{node}</Box>
  </Box>
);

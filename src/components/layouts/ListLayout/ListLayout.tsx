import type { ReactNode } from 'react';
import Box from '@mui/material/Box';

export interface ListLayoutProps {
  /** The page's h1 and SearchField; the page sets the search width. */
  toolbar: ReactNode;
  /** The JobAccordionList or a StateMessage. */
  content: ReactNode;
}

export function ListLayout({ toolbar, content }: ListLayoutProps) {
  return (
    <Box>
      {/* Title on the left, search on the right; when they do not fit, the search wraps below. */}
      <Box
        data-slot="toolbar"
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          columnGap: 3,
          rowGap: 2,
          mb: 3,
        }}
      >
        {toolbar}
      </Box>
      <Box data-slot="content" sx={{ minWidth: 0 }}>
        {content}
      </Box>
    </Box>
  );
}

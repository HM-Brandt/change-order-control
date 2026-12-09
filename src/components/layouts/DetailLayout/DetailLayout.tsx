import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';

export interface DetailLayoutProps {
  /** The "Back to jobs" link (a router Link built by the page). */
  back?: ReactNode;
  /** The ChangeOrderHeader (and, above it, the draft ActionAlert). */
  header: ReactNode;
  /** Tasks, signatures and costs; a fragment is spaced like separate sections. */
  sections: ReactNode;
  /** The CostActionsBar. Without it no space is reserved at the bottom. */
  footer?: ReactNode;
}

export function DetailLayout({ back, header, sections, footer }: DetailLayoutProps) {
  return (
    // useFlexGap: without it Stack resets the children's margins, and `back` needs its own.
    <Stack spacing={3} useFlexGap>
      {back && (
        // Closer to the header than the sections are to each other.
        <Box data-slot="back" sx={{ mb: -1 }}>
          {back}
        </Box>
      )}
      <Box data-slot="header">{header}</Box>
      <Stack data-slot="sections" spacing={3} useFlexGap>
        {sections}
      </Stack>
      {footer && (
        // Sticky, not fixed: it stays visible while scrolling and rests in the flow at the end,
        // so there is no padding to reserve for a height that changes when the buttons wrap.
        // The strip in the background color hides the content passing under it; the border
        // comes from the CostActionsBar Paper, so there is no shadow.
        <Box
          data-slot="footer"
          sx={{
            position: 'sticky',
            bottom: 0,
            zIndex: (theme) => theme.zIndex.appBar - 1,
            bgcolor: 'background.default',
            pt: 1.5,
            pb: { xs: 'calc(12px + env(safe-area-inset-bottom))', md: 2 },
          }}
        >
          {footer}
        </Box>
      )}
    </Stack>
  );
}

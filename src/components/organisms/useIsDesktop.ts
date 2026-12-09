import type { Theme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';

/** `true` from `md` (900 px) up: tables and rows. Below it: cards (D12). */
export function useIsDesktop(): boolean {
  // A SPA has no server render, so noSsr avoids a first render with the wrong variant.
  return useMediaQuery((theme: Theme) => theme.breakpoints.up('md'), { noSsr: true });
}

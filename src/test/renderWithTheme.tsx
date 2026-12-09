import type { ReactElement } from 'react';
import { ThemeProvider } from '@mui/material/styles';
import { render, type RenderOptions } from '@testing-library/react';
import { theme } from '@/app/theme';

// Component tests render inside the real theme, the same one the app uses (D15: atoms read the
// palette and typography from it). Atoms may not import `@/app`, so their tests go through here.
const withTheme = (ui: ReactElement) => <ThemeProvider theme={theme}>{ui}</ThemeProvider>;

export function renderWithTheme(ui: ReactElement, options?: Omit<RenderOptions, 'wrapper'>) {
  const result = render(withTheme(ui), options);
  return { ...result, rerender: (next: ReactElement) => result.rerender(withTheme(next)) };
}

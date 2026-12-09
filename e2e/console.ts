import type { Page } from '@playwright/test';

/**
 * Collects what the page reports while a test runs: every `console.error` / `console.warn` and every uncaught
 * page error. In the e2e "mock API" mode (.env.e2e) an `/api/...` request without an MSW handler
 * is logged as `[MSW] No mock for <METHOD> <url>` (src/mocks/browser.ts), so a missing mock shows
 * up here instead of reaching a real service.
 */
export function watchConsole(page: Page) {
  const consoleErrors: string[] = [];
  const consoleWarnings: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
    if (message.type() === 'warning') consoleWarnings.push(message.text());
  });
  page.on('pageerror', (error) => pageErrors.push(`${error.name}: ${error.message}`));
  return {
    consoleErrors,
    consoleWarnings,
    pageErrors,
    /** The `console.error`s of MSW (an endpoint without a mock). */
    mswErrors: () => consoleErrors.filter((text) => text.includes('[MSW]')),
  };
}

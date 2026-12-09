import { defineConfig, devices } from '@playwright/test';

// Its own port and Vite mode (.env.e2e: MSW mocks every API), so a regular `pnpm dev` on 5173,
// which talks to the real services, is never reused by mistake.
const port = 5174;
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: './e2e',
  use: {
    baseURL,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `pnpm exec vite --mode e2e --port ${port}`,
    url: baseURL,
    reuseExistingServer: true,
  },
});

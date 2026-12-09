import { expect, test } from '@playwright/test';
import { mockCredentials } from '../src/mocks/fixtures/auth';
import { watchConsole } from './console';

// 12.4 (D14): the happy path of the whole app against `vite --mode e2e`, where MSW in the browser
// answers every endpoint (login, jobs, employees, change orders and costs) with the fixtures of
// src/mocks/fixtures. No `page.route`: neither the gateway nor the local API is needed.
//
// Fixtures: job 7 is "Riverside Warehouse" (#2408) with 15 FINALIZED orders without costs;
// Change Order 20 (Glen Harper, 06/04/2026) is FINALIZED, amount 0, with tasks 19 and 21.

test('dev sign-in, filter, expand, open a FINALIZED order, capture a line, save, see the totals and its cost in the list, and sign out', async ({
  page,
}) => {
  const watched = watchConsole(page);

  // 1. Dev sign-in with the mock user (no auth_token yet).
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();
  await page.getByLabel('Email').fill(mockCredentials.email);
  await page.getByLabel('Password').fill(mockCredentials.password);
  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Change orders by job' })).toBeVisible();
  // The mock API is on: the header says so.
  const banner = page.getByRole('banner');
  await expect(banner.getByText('Mock API')).toBeVisible();
  // 14.2 / 14.3: the header shows the HM Brandt logo and the user of the session (the `sub` of the
  // mock token) next to "Sign out".
  await expect(banner.getByRole('img', { name: 'HM Brandt Demolition' })).toBeVisible();
  await expect(banner.getByText(mockCredentials.email, { exact: true })).toBeVisible();
  await expect(banner.getByRole('button', { name: 'Sign out' })).toBeVisible();
  // The tokens of the mock login are stored like the gateway's: the access token is an unsigned
  // JWT (14.1) and the refresh token its pair.
  expect(await page.evaluate(() => localStorage.getItem('auth_token'))).toMatch(
    /^[\w-]+\.[\w-]+\.mock-signature-1$/,
  );
  expect(await page.evaluate(() => localStorage.getItem('refresh_token'))).toBe('mock-refresh-1');

  // A marker on window: it survives client-side navigations only, so a page reload would drop it
  // (12.5: opening a report from the list and going back does not reload the app).
  await page.evaluate(() => Object.assign(window, { __e2eNoReload: true }));

  // 2. Filter by the job number: only job 2408 stays, with 15 pending costs.
  const jobs = page.getByRole('region', { name: 'Jobs with change orders' });
  await expect(jobs).toBeVisible();
  await page.getByLabel('Search jobs').fill('2408');
  const job = jobs.getByRole('button', { name: /Riverside Warehouse/ });
  await expect(jobs.getByRole('button', { expanded: false })).toHaveCount(1);
  await expect(job).toContainText('15 pending costs');

  // 3. Expand it: Change Order 20 is FINALIZED without costs, so its "Cost" column says
  // "Pending" (13.3). Then open it.
  await job.click();
  await expect(job).toHaveAttribute('aria-expanded', 'true');
  const open = page.getByRole('link', { name: 'Open change order from Glen Harper, 06/04/2026' });
  await expect(open).toHaveAttribute('href', '/change-orders/20');
  const changeOrder20Row = page.getByRole('listitem').filter({ has: open });
  await expect(page.getByText('Cost', { exact: true })).toBeVisible();
  await expect(changeOrder20Row.getByText('Pending', { exact: true })).toBeVisible();
  await expect(changeOrder20Row).not.toContainText('$');
  await open.click();

  await expect(page).toHaveURL(/\/change-orders\/20$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Riverside Warehouse' })).toBeVisible();
  const header = page.locator('[data-slot="header"]');
  await expect(header.getByText('Finalized')).toBeVisible();
  const headerTotal = header.locator('dt:text-is("Order total") + dd');
  await expect(headerTotal).toHaveText('$0.00');

  // 4. In task 19, add a Foreman line 1 × 6 × 117 → $702.00.
  const costs = page.getByRole('region', { name: 'Costs' });
  await expect(costs).toBeVisible();
  await expect(page.getByRole('progressbar', { name: 'Loading costs…' })).toHaveCount(0);
  // Both tasks of Change Order 20 share their name: the editor is picked by its task id.
  const task19 = costs.locator('[data-task-id="19"]');
  await task19.getByRole('button', { name: 'Add line' }).click();
  const line = task19.getByRole('group', { name: 'Line 1' });
  await line.getByRole('combobox', { name: 'Category' }).selectOption('FOREMAN');
  await line.getByRole('textbox', { name: 'Quantity' }).fill('1');
  await line.getByRole('textbox', { name: 'Hours' }).fill('6');
  await line.getByRole('textbox', { name: 'Rate' }).fill('117');

  await expect(line).toContainText('$702.00');
  await expect(task19.getByText('Subtotal', { exact: true }).locator('..')).toHaveText(
    /^Subtotal\s*\$702\.00$/,
  );
  const footer = page.locator('[data-slot="footer"]');
  await expect(footer.getByText('Order total', { exact: true }).locator('..')).toHaveText(
    /^Order total\s*\$702\.00$/,
  );
  await expect(page.getByText('Unsaved changes')).toBeVisible();

  // 5. Save: "Costs saved", the order total is $702.00 and Save is disabled again.
  const save = page.getByRole('button', { name: 'Save costs' });
  await expect(save).toBeEnabled();
  await save.click();

  await expect(page.getByText('Costs saved')).toBeVisible();
  await expect(headerTotal).toHaveText('$702.00');
  await expect(footer.getByText('Order total', { exact: true }).locator('..')).toHaveText(
    /^Order total\s*\$702\.00$/,
  );
  await expect(save).toBeDisabled();
  await expect(page.getByText('Unsaved changes')).toHaveCount(0);
  // The form holds what the server returned.
  await expect(
    page
      .locator('[data-task-id="19"]')
      .getByRole('group', { name: 'Line 1' })
      .getByRole('textbox', { name: 'Rate' }),
  ).toHaveValue('117.00');

  // 6. Back to the list (no reload): job 2408 has one pending cost less, it is still expanded
  // and the "Cost" column of Change Order 20 shows the saved amount instead of "Pending" (13.3).
  await page.getByRole('link', { name: 'Back to jobs' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Change orders by job' })).toBeVisible();
  const jobAgain = page
    .getByRole('region', { name: 'Jobs with change orders' })
    .getByRole('button', { name: /Riverside Warehouse/ });
  await expect(jobAgain).toContainText('14 pending costs');
  await expect(jobAgain).toHaveAttribute('aria-expanded', 'true');
  await expect(changeOrder20Row.getByText('$702.00', { exact: true })).toBeVisible();
  await expect(changeOrder20Row.getByText('Pending', { exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => (window as { __e2eNoReload?: boolean }).__e2eNoReload)).toBe(
    true,
  );

  // 7. "Sign out" (nothing unsaved, so it does not ask): both tokens are removed and the dev
  // sign-in comes back without the "session expired" notice (14.3).
  await banner.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByText('Your session has expired')).toHaveCount(0);
  await expect(page.getByRole('banner')).toHaveCount(0);
  expect(
    await page.evaluate(() => [
      localStorage.getItem('auth_token'),
      localStorage.getItem('refresh_token'),
    ]),
  ).toEqual([null, null]);

  // 8. No endpoint without a mock, no page error and a clean console (12.1).
  expect(watched.mswErrors()).toEqual([]);
  expect(watched.pageErrors).toEqual([]);
  expect(watched.consoleErrors).toEqual([]);
  // 12.5: the lazy pages have their hydrate fallback, so React Router does not warn about it.
  expect(watched.consoleWarnings.filter((text) => text.includes('HydrateFallback'))).toEqual([]);
});

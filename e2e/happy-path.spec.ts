import { expect, test, type Download, type Page } from '@playwright/test';
import { mockCredentials } from '../src/mocks/fixtures/auth';
import { watchConsole } from './console';

// 12.4 (D14): the happy path of the whole app against `vite --mode e2e`, where MSW in the browser
// answers every endpoint (login, jobs, employees, change orders and costs) with the fixtures of
// src/mocks/fixtures. No `page.route`: neither the gateway nor the local API is needed.
//
// Fixtures: job 7 is "Riverside Warehouse" (#2408) with 15 FINALIZED orders without costs;
// Change Order 20 (Glen Harper, 06/04/2026) is FINALIZED, amount 0, with tasks 19 and 21.

/** The bytes behind a blob: URL of the app, read from the page that created it (one char per byte). */
async function pdfOf(page: Page, blobUrl: string): Promise<string> {
  return page.evaluate(async (url) => {
    const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer());
    let text = '';
    for (const byte of bytes) text += String.fromCharCode(byte);
    return text;
  }, blobUrl);
}

/**
 * Runs `click`, waits for the new tab it opens (D16: `window.open` in the click) and returns that
 * tab and the URL it was sent to. Headless Chromium has no PDF viewer, so going to the PDF's
 * blob: URL turns into a download of that URL; a browser with a viewer commits the navigation.
 * Either way the tab went to the blob: URL.
 */
async function openedPdfTab(page: Page, click: () => Promise<void>) {
  const opened = new Promise<{ tab: Page; download: Promise<Download> }>((resolve) => {
    // Listening in the 'page' event itself: the download cannot start before it.
    page.context().once('page', (tab) => resolve({ tab, download: tab.waitForEvent('download') }));
  });
  await click();
  const { tab, download } = await opened;
  const never = new Promise<string>(() => {});
  const url = await Promise.race([
    download.then((file) => file.url()),
    tab.waitForURL(/^blob:/, { waitUntil: 'commit' }).then(
      () => tab.url(),
      () => never,
    ),
  ]);
  return { tab, url };
}

/** Page objects of a PDF (`/Type /Pages` also contains "/Type /Page"). */
const pageCount = (pdf: string) => (pdf.match(/\/Type \/Page\b/g) ?? []).length;

test('dev sign-in, filter, expand, open a FINALIZED order, capture a line and a 5% Taxes adjustment, save, print it, see the totals and its cost in the list, print two reports, and sign out', async ({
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

  // 4b. 17.3: in the "Order summary", a "Taxes" adjustment of 5 % over the $702.00 subtotal:
  // "Taxes (5%)" $35.10 and an order total of $737.10, also in the footer.
  const summary = costs.getByRole('region', { name: 'Order summary' });
  await expect(summary).toBeVisible();
  await summary.getByRole('textbox', { name: 'Adjustment name' }).fill('Taxes');
  await summary.getByRole('textbox', { name: 'Percentage' }).fill('5');
  const summaryRow = (label: string) => summary.getByText(label, { exact: true }).locator('..');
  await expect(summaryRow('Subtotal')).toHaveText(/^Subtotal\s*\$702\.00$/);
  await expect(summaryRow('Taxes (5%)')).toHaveText(/^Taxes \(5%\)\s*\$35\.10$/);
  await expect(summaryRow('Order total')).toHaveText(/^Order total\s*\$737\.10$/);
  await expect(footer.getByText('Order total', { exact: true }).locator('..')).toHaveText(
    /^Order total\s*\$737\.10$/,
  );

  // 5. Save: "Costs saved", the order total is $737.10 (subtotal + adjustment) and Save is
  // disabled again.
  const save = page.getByRole('button', { name: 'Save costs' });
  await expect(save).toBeEnabled();
  await save.click();

  await expect(page.getByText('Costs saved')).toBeVisible();
  await expect(headerTotal).toHaveText('$737.10');
  await expect(footer.getByText('Order total', { exact: true }).locator('..')).toHaveText(
    /^Order total\s*\$737\.10$/,
  );
  // The saved breakdown comes back from the server.
  await expect(summary.getByRole('textbox', { name: 'Adjustment name' })).toHaveValue('Taxes');
  await expect(summary.getByRole('textbox', { name: 'Percentage' })).toHaveValue('5');
  await expect(summaryRow('Subtotal')).toHaveText(/^Subtotal\s*\$702\.00$/);
  await expect(summaryRow('Taxes (5%)')).toHaveText(/^Taxes \(5%\)\s*\$35\.10$/);
  await expect(summaryRow('Order total')).toHaveText(/^Order total\s*\$737\.10$/);
  await expect(save).toBeDisabled();
  await expect(page.getByText('Unsaved changes')).toHaveCount(0);
  // The form holds what the server returned.
  await expect(
    page
      .locator('[data-task-id="19"]')
      .getByRole('group', { name: 'Line 1' })
      .getByRole('textbox', { name: 'Rate' }),
  ).toHaveValue('117.00');

  // 5b. 16.3 (D16): "Print" (nothing unsaved, so it does not ask) opens a new tab in the click,
  // which then goes to the PDF's blob: URL. The mock API answers the GET with a one-page PDF.
  const detail = await openedPdfTab(page, () =>
    page.getByRole('button', { name: 'Print change order #0' }).click(),
  );
  expect(detail.url).toMatch(/^blob:http:\/\/localhost:5174\//);
  const detailPdf = await pdfOf(page, detail.url);
  expect(detailPdf.startsWith('%PDF-')).toBe(true);
  expect(pageCount(detailPdf)).toBe(1);
  expect(detailPdf).toContain('(Change order #20) Tj');
  expect(detailPdf).toContain('(Prepared by Glen Harper) Tj');
  await detail.tab.close();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveCount(0);

  // 6. Back to the list (no reload): job 2408 has one pending cost less, it is still expanded
  // and the "Cost" column of Change Order 20 shows the saved amount, with the adjustment, instead
  // of "Pending" (13.3, 17.2).
  await page.getByRole('link', { name: 'Back to jobs' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Change orders by job' })).toBeVisible();
  const jobAgain = page
    .getByRole('region', { name: 'Jobs with change orders' })
    .getByRole('button', { name: /Riverside Warehouse/ });
  await expect(jobAgain).toContainText('14 pending costs');
  await expect(jobAgain).toHaveAttribute('aria-expanded', 'true');
  await expect(changeOrder20Row.getByText('$737.10', { exact: true })).toBeVisible();
  await expect(changeOrder20Row.getByText('Pending', { exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => (window as { __e2eNoReload?: boolean }).__e2eNoReload)).toBe(
    true,
  );

  // 6b. 16.4 (D16): select two reports of job 2408 and "Print selected" opens another tab with
  // one PDF of both, in the list's order (Change Order 21 of 06/06/2026 before 20 of 06/04/2026).
  await page
    .getByRole('checkbox', { name: 'Select change order #0 from Glen Harper, 06/04/2026' })
    .check();
  await page
    .getByRole('checkbox', { name: 'Select change order #0 from Indy Vaughn, 06/06/2026' })
    .check();
  const selectionBar = page.getByTestId('report-selection-bar');
  await expect(selectionBar.getByRole('status')).toHaveText('2 selected');
  const list = await openedPdfTab(page, () =>
    selectionBar.getByRole('button', { name: 'Print selected' }).click(),
  );
  expect(list.url).toMatch(/^blob:http:\/\/localhost:5174\//);
  expect(list.url).not.toBe(detail.url);
  const listPdf = await pdfOf(page, list.url);
  expect(pageCount(listPdf)).toBe(2);
  expect([...listPdf.matchAll(/\(Change order #(\d+)\) Tj/g)].map((match) => match[1])).toEqual([
    '21',
    '20',
  ]);
  await list.tab.close();
  await expect(selectionBar.getByRole('status')).toHaveText('2 selected');
  await expect(page.getByRole('alert')).toHaveCount(0);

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

import { expect, test, type Locator, type Page } from '@playwright/test';
import { mockAccessToken } from '../src/mocks/fixtures/auth';
import { watchConsole } from './console';

/** The page has no horizontal scroll. */
async function expectNoHorizontalScroll(page: Page) {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
}

/** 14.2: the logo keeps the aspect ratio of hmbLogo.png (767×251) and its natural width. */
async function expectLogoNotDeformed(logo: Locator) {
  await expect(logo).toBeVisible();
  const ratios = await logo.evaluate((img: HTMLImageElement) => ({
    natural: img.naturalWidth / img.naturalHeight,
    rendered: img.getBoundingClientRect().width / img.getBoundingClientRect().height,
    loaded: img.complete && img.naturalWidth > 0,
  }));
  expect(ratios.loaded).toBe(true);
  expect(ratios.natural).toBeCloseTo(767 / 251, 2);
  expect(Math.abs(ratios.rendered - ratios.natural)).toBeLessThan(0.05);
}

// The e2e server runs Vite in "mock API" mode (.env.e2e, 12.4): MSW in the browser answers every
// endpoint with the fixtures of src/mocks/fixtures, so the smoke tests need no `page.route` and
// depend neither on the gateway nor on the local API (nor on the fake token).

// Happy-path smoke. The app routes sit behind AuthGate (3.4): the session tests put a token
// in localStorage before the app loads, as the shared login app would.

test.describe('with a session', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('auth_token', 'e2e'));
  });

  test('the list route loads', async ({ page }) => {
    const watched = watchConsole(page);
    await page.goto('/');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Change orders by job' }),
    ).toBeVisible();
    await expect(page.getByRole('region', { name: 'Jobs with change orders' })).toBeVisible();
    expect(watched.mswErrors()).toEqual([]);
    expect(watched.pageErrors).toEqual([]);
  });

  test('navigating directly to /change-orders/20 shows its detail', async ({ page }) => {
    const watched = watchConsole(page);

    // Change Order 20 belongs to job 7: the detail is titled by the job name (group 10).
    await page.goto('/change-orders/20');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Riverside Warehouse' }),
    ).toBeVisible();

    await page.reload();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Riverside Warehouse' }),
    ).toBeVisible();
    // The order's costs come from the MSW costs mock too: no endpoint went unmocked.
    await expect(page.getByRole('region', { name: 'Costs' })).toBeVisible();
    expect(watched.mswErrors()).toEqual([]);
    expect(watched.pageErrors).toEqual([]);
  });
});

test('without a session in dev, / shows the dev sign-in form', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();
  await expect(page.getByLabel('Email')).toBeVisible();
  await expect(page.getByLabel('Password')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Change orders by job' })).toHaveCount(
    0,
  );
});

test('the component catalog opens with its sections and the pending plate', async ({ page }) => {
  await page.goto('/_catalog');
  await expect(page.getByRole('heading', { level: 1, name: 'Component catalog' })).toBeVisible();

  const nav = page.locator('nav[aria-label="Catalog sections"]');
  await expect(nav).toBeVisible();
  for (const anchor of ['#tokens', '#atoms', '#molecules', '#organisms', '#layouts']) {
    await expect(nav.locator(`a[href="${anchor}"]`)).toBeVisible();
  }

  // The Tokens section shows the orange pending plate (1.6); the Atoms section has its own
  // CountBadge with the same text, so each one is looked up inside its section.
  await expect(page.locator('#tokens .MuiChip-root', { hasText: '2 pending costs' })).toBeVisible();
  await expect(
    page.locator('#atoms [data-tone="pending"]', { hasText: '2 pending costs' }),
  ).toBeVisible();
});

// 13.2: the catalog, with the "Cost" column in ReportSummary (row and card) and ReportList, has
// no horizontal scroll on a phone nor on a desktop. 14.2 adds 768 px (tablet, the account menu).
for (const width of [375, 768, 1280]) {
  test(`the component catalog has no horizontal scroll at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/_catalog');
    await expect(page.getByRole('heading', { level: 1, name: 'Component catalog' })).toBeVisible();
    // The new cost states are on the page: the PendingMark atom and the costed report.
    // (The state captions of the catalog say "Pending" too; the atom's label is a span.)
    await expect(page.locator('#atoms span:text-is("Pending")')).toBeVisible();
    await expect(page.locator('#molecules').getByText('$1,250.00').first()).toBeVisible();
    // 17.3: the three states of CostAdjustmentEditor ("Order summary") are on the page.
    await expect(
      page.locator('#organisms').getByRole('region', { name: 'Order summary' }),
    ).toHaveCount(3);
    await expect(page.locator('#organisms').getByText('Taxes (5%)', { exact: true })).toHaveCount(
      2,
    );

    await expectNoHorizontalScroll(page);
  });

  // 17.3: the detail page with the "Order summary" filled in (a line and a 5 % "Taxes"
  // adjustment) has no horizontal scroll on a phone, a tablet nor a desktop.
  test(`the detail page with an adjustment has no horizontal scroll at ${width} px`, async ({
    page,
  }) => {
    const watched = watchConsole(page);
    await page.addInitScript(() => localStorage.setItem('auth_token', 'e2e'));
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/change-orders/20');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Riverside Warehouse' }),
    ).toBeVisible();
    await expect(page.getByRole('progressbar', { name: 'Loading costs…' })).toHaveCount(0);

    const task19 = page.locator('[data-task-id="19"]');
    await task19.getByRole('button', { name: 'Add line' }).click();
    const line = task19.getByRole('group', { name: 'Line 1' });
    await line.getByRole('combobox', { name: 'Category' }).selectOption('FOREMAN');
    await line.getByRole('textbox', { name: 'Quantity' }).fill('1');
    await line.getByRole('textbox', { name: 'Hours' }).fill('6');
    await line.getByRole('textbox', { name: 'Rate' }).fill('117');
    const summary = page.getByRole('region', { name: 'Order summary' });
    await summary.getByRole('textbox', { name: 'Adjustment name' }).fill('Taxes');
    await summary.getByRole('textbox', { name: 'Percentage' }).fill('5');
    await expect(summary.getByText('Taxes (5%)', { exact: true })).toBeVisible();
    await summary.scrollIntoViewIfNeeded();

    await expectNoHorizontalScroll(page);
    expect(watched.mswErrors()).toEqual([]);
    expect(watched.pageErrors).toEqual([]);
  });

  // 14.2: the BrandLogo atom, the UserMenu molecule and the AppHeader organism of the catalog.
  test(`the catalog's logo is not deformed and a long email is cut with an ellipsis at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/_catalog');
    await expect(page.getByRole('heading', { level: 1, name: 'Component catalog' })).toBeVisible();

    await expectLogoNotDeformed(
      page.locator('#atoms').getByRole('img', { name: 'HM Brandt Demolition' }),
    );

    const longEmail = page.locator('#molecules [title$="@hmbrandtdemolition.example.com"]');
    await longEmail.scrollIntoViewIfNeeded();
    await expect(longEmail).toBeVisible();
    const name = await longEmail.evaluate((element) => ({
      textOverflow: getComputedStyle(element).textOverflow,
      whiteSpace: getComputedStyle(element).whiteSpace,
      truncated: element.scrollWidth > element.clientWidth,
      width: element.getBoundingClientRect().width,
    }));
    expect(name).toEqual({
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
      truncated: true,
      width: expect.any(Number) as number,
    });
    expect(name.width).toBeLessThanOrEqual(240);

    await expectNoHorizontalScroll(page);
  });

  // 14.2 / 14.3: the app's header with a session whose token carries the user (like the mock
  // login's): the logo, the user inline from 900 px or the account menu below, and no horizontal
  // scroll.
  test(`the app header shows the logo and the user without horizontal scroll at ${width} px`, async ({
    page,
  }) => {
    const watched = watchConsole(page);
    await page.addInitScript((token) => {
      localStorage.setItem('auth_token', token);
      localStorage.setItem('refresh_token', 'mock-refresh-1');
    }, mockAccessToken(1));
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Change orders by job' }),
    ).toBeVisible();
    await expect(page.getByRole('region', { name: 'Jobs with change orders' })).toBeVisible();

    const banner = page.getByRole('banner');
    await expectLogoNotDeformed(banner.getByRole('img', { name: 'HM Brandt Demolition' }));
    if (width >= 900) {
      await expect(banner.getByText('boss@example.com', { exact: true })).toBeVisible();
      await expect(banner.getByRole('button', { name: 'Sign out' })).toBeVisible();
      await expect(banner.getByRole('button', { name: 'Account' })).toHaveCount(0);
    } else {
      await expect(banner.getByRole('button', { name: 'Account' })).toBeVisible();
      await expect(banner.getByRole('button', { name: 'Sign out' })).toHaveCount(0);
      await banner.getByRole('button', { name: 'Account' }).click();
      const menu = page.getByRole('menu', { name: 'Account' });
      await expect(menu.getByText('boss@example.com', { exact: true })).toBeVisible();
      await expect(menu.getByRole('menuitem', { name: 'Sign out' })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(menu).toHaveCount(0);
    }

    await expectNoHorizontalScroll(page);
    expect(watched.mswErrors()).toEqual([]);
    expect(watched.pageErrors).toEqual([]);
  });
}

// 14.2: the favicon is the HM Brandt icon, served by Vite.
test('the page declares the HM Brandt favicon and it loads', async ({ page, request }) => {
  await page.goto('/');
  const href = await page.locator('link[rel="icon"]').getAttribute('href');
  expect(href).toMatch(/hmbrandicono.*\.ico$/);
  const response = await request.get(new URL(href ?? '', page.url()).toString());
  expect(response.status()).toBe(200);
  expect((await response.body()).byteLength).toBeGreaterThan(0);
});

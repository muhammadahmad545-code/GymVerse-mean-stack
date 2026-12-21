import { expect, test } from '@playwright/test';
import { signInAsDemo } from './helpers';

test('the mobile menu opens and links work on a phone', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Menu' }).click();
  const nav = page.getByRole('navigation', { name: 'Main' }).last();
  await nav.getByRole('link', { name: 'Programs' }).click();
  await expect(page).toHaveURL(/\/programs$/);
  // Nothing spills off the side of a phone screen.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('member messages fit a phone screen and open below the list', async ({ page }) => {
  await signInAsDemo(page, 'member');
  await page.goto('/dashboard/messages');
  await page.getByRole('button', { name: /Deadlift form check/ }).click();
  await expect(page.getByText('Sent to Ayesha Siddiqui')).toBeInViewport();
  const width = page.viewportSize()!.width;
  // Everything in the page fits, except items inside sideways-scrolling strips such as the tab bar.
  const widest = await page.locator('main').evaluate((m) =>
    Math.max(
      ...[...m.querySelectorAll('*')]
        .filter((e) => !e.parentElement?.closest('.tabs, .table-wrap, [class*="overflow-x-auto"]'))
        .map((e) => e.getBoundingClientRect().right),
    ),
  );
  expect(widest).toBeLessThanOrEqual(width + 1);
});

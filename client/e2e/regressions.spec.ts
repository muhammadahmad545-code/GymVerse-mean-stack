import { expect, test } from '@playwright/test';
import { signInAsDemo } from './helpers';

test('a "#" link scrolls within the page instead of loading the home page', async ({ page }) => {
  await page.goto('/blog');
  await page.locator('main a[href^="/blog/"]').first().click();
  await page.locator('a[href="#comments"]').click();
  await expect(page).toHaveURL(/\/blog\/.+/);
  await expect(page.locator('#comments')).toBeInViewport();
});

test('changes made only with buttons are not lost without asking', async ({ page }) => {
  await signInAsDemo(page, 'trainer');
  await page.goto('/studio/programs');
  await page.locator('main a[href^="/studio/programs/"]:not([href$="/new"])').first().click();
  await page.getByRole('button', { name: 'Remove session 1', exact: true }).click();
  await page.getByRole('link', { name: 'My programs' }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Your unsaved changes will be lost.');
  await dialog.getByRole('button', { name: 'Keep it' }).click();
  await expect(page).toHaveURL(/\/studio\/programs\/[0-9a-f]{24}$/);
});

test('nothing decorative lies over the map button on a wide screen', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 980 });
  await page.goto('/');
  await page.getByRole('link', { name: 'Find us on the map' }).click({ timeout: 10_000 });
  await expect(page).toHaveURL(/\/contact$/);
});

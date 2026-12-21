import { expect, test } from '@playwright/test';
import { signInAsDemo } from './helpers';

const PROGRAM = '20-minute HIIT for busy weeks';

test('the demo member enrolls in a program and ticks off a session', async ({ page }) => {
  await signInAsDemo(page, 'member');

  await page.goto('/programs');
  await page.getByRole('link', { name: PROGRAM }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: PROGRAM })).toBeVisible();

  await page.getByRole('button', { name: 'Enroll in this program' }).click();
  await expect(page.getByText('You are enrolled', { exact: true })).toBeVisible();

  const progress = page.getByRole('progressbar', { name: 'Program progress' });
  await expect(progress).toHaveAttribute('aria-valuenow', '0');
  await page.getByRole('button', { name: 'Mark as done: Lower body intervals' }).first().click();
  await expect(page.getByRole('button', { name: 'Mark as not done: Lower body intervals' }).first()).toBeVisible();
  await expect(progress).not.toHaveAttribute('aria-valuenow', '0');

  // The dashboard shows the same progress, read back from the API.
  await page.goto('/dashboard');
  await expect(page.getByRole('progressbar', { name: `Progress in ${PROGRAM}` })).toBeVisible();
  await expect(page.getByText(/^1 of \d+ sessions$/)).toBeVisible();
});

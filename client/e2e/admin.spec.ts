import { expect, test } from '@playwright/test';
import { signInAsDemo } from './helpers';

test('the admin approves a trainer application and sees the email in the outbox', async ({ page }) => {
  await signInAsDemo(page, 'admin');
  await page.goto('/admin/trainers');

  const card = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Danish Ali' }) });
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: 'Approve' }).click();
  await expect(page.getByText('Danish Ali is now a trainer.')).toBeVisible();

  await page.goto('/admin/outbox');
  const row = page.getByRole('row').filter({ hasText: 'danish.ali@gymverse.demo' }).filter({ hasText: 'GymVerse trainer application: approved' });
  await expect(row).toBeVisible();
  await row.getByRole('button').click();
  await expect(page.getByRole('heading', { name: 'GymVerse trainer application: approved' })).toBeVisible();
});

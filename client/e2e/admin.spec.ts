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

test('the admin edits the gym details and visitors see them', async ({ page, browser }) => {
  await signInAsDemo(page, 'admin');
  await page.goto('/admin/settings');
  await expect(page.getByRole('heading', { name: 'Site settings' })).toBeVisible();

  // Checked before saving.
  await page.getByLabel('Address', { exact: true }).fill('');
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByText('Write the address in 3 to 120 characters.')).toBeVisible();

  await page.getByLabel('Address', { exact: true }).fill('Clifton Block 5, Karachi');
  await page.getByLabel('City and country').fill('Karachi, Pakistan');
  const rows = await page.getByLabel('Days').count();
  await page.getByRole('button', { name: 'Add row' }).click();
  // The new row is drawn on the next frame; wait for it before typing into the last row.
  await expect(page.getByLabel('Days')).toHaveCount(rows + 1);
  await page.getByLabel('Days').last().fill('Public holidays');
  await page.getByLabel('Times').last().fill('Closed');
  await page.getByLabel('Latitude').fill('24.8138');
  await page.getByLabel('Longitude').fill('67.0299');
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByText(/^\s*Site settings saved/)).toBeVisible();

  const visitor = await browser.newPage();
  await visitor.goto('/contact');
  const main = visitor.getByRole('main');
  await expect(main.getByText('Clifton Block 5, Karachi')).toBeVisible();
  await expect(main.getByText('Public holidays')).toBeVisible();
  await expect(visitor.locator('iframe[title="Map of Clifton Block 5, Karachi"]')).toHaveAttribute('src', /marker=24\.81380,67\.02990/);
  await expect(visitor.getByRole('contentinfo').getByText('Clifton Block 5, Karachi')).toBeVisible();
  await visitor.close();
});

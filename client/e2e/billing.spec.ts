import { expect, test } from '@playwright/test';
import { signInAsDemo, unique } from './helpers';

test('a member asks for a plan, the owner records the payment, and the membership starts', async ({ page, browser }) => {
  const name = `Bilal ${unique()}`;
  await page.goto('/auth/register');
  await page.getByLabel('Full name').fill(name);
  await page.getByLabel('Email', { exact: true }).fill(`pay.${unique()}@example.com`);
  await page.getByLabel('Password', { exact: true }).fill('StrongPass1');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.goto('/dashboard/membership');
  await page.getByRole('button', { name: 'Join Standard' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Join', exact: true }).click();
  await expect(page.getByText('Waiting for your payment')).toBeVisible();

  const desk = await (await browser.newContext()).newPage();
  await signInAsDemo(desk, 'admin');
  await desk.goto('/admin/members');
  await desk.getByRole('button', { name: `Record a payment from ${name}` }).click();
  await expect(desk.getByLabel('Amount received (PKR)')).toHaveValue('6000');
  await desk.locator('form').getByRole('button', { name: 'Record payment' }).click();
  await desk.getByRole('dialog').getByRole('button', { name: 'Record payment' }).click();
  await expect(desk.getByText('Payment recorded.')).toBeVisible();
  await desk.getByRole('link', { name: 'Payments', exact: true }).last().click();
  await expect(desk.getByRole('row', { name: new RegExp(name) })).toContainText('PKR 6,000');
  await desk.context().close();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Your payments' })).toBeVisible();
  await expect(page.getByText('Waiting for your payment')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Cancel membership' })).toBeVisible();
});

test('a paid program stays locked until the owner records the payment', async ({ page, browser }) => {
  const name = `Sana ${unique()}`;
  const program = 'Starting Strength: the first 12 weeks';
  await page.goto('/auth/register');
  await page.getByLabel('Full name').fill(name);
  await page.getByLabel('Email', { exact: true }).fill(`program.${unique()}@example.com`);
  await page.getByLabel('Password', { exact: true }).fill('StrongPass1');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.goto('/programs');
  await page.getByRole('link', { name: program }).first().click();
  await expect(page.getByText('3 sets of 5 on each lift')).toHaveCount(0);
  await page.getByRole('button', { name: 'Get this program' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Get program' }).click();
  await expect(page.getByText('Pay PKR 2,500 at the front desk and the program opens.')).toBeVisible();
  const address = page.url();

  await page.goto('/dashboard');
  await expect(page.getByText('Pay PKR 2,500 at the front desk and it opens.')).toBeVisible();

  const desk = await (await browser.newContext()).newPage();
  await signInAsDemo(desk, 'admin');
  await desk.goto('/admin/members');
  await desk.getByRole('button', { name: `Record a payment from ${name} for ${program}` }).click();
  await expect(desk.getByLabel('Amount received (PKR)')).toHaveValue('2500');
  await desk.locator('form').getByRole('button', { name: 'Record payment' }).click();
  await desk.getByRole('dialog').getByRole('button', { name: 'Record payment' }).click();
  await expect(desk.getByText('Payment recorded.')).toBeVisible();
  await desk.getByRole('link', { name: 'Payments', exact: true }).last().click();
  await expect(desk.getByRole('row', { name: new RegExp(name) })).toContainText('PKR 2,500');
  await desk.context().close();

  await page.goto(address);
  await expect(page.getByText('You are enrolled', { exact: true })).toBeVisible();
  await expect(page.getByText('3 sets of 5 on each lift').first()).toBeVisible();
});

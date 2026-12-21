import { expect, test } from '@playwright/test';
import { unique } from './helpers';

test('a visitor signs up and lands on their dashboard', async ({ page }) => {
  const email = `e2e.${unique()}@example.com`;
  await page.goto('/auth/register');

  // The form checks itself before calling the API.
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Enter your name (2 to 60 characters).')).toBeVisible();
  await expect(page.getByText('Use at least 8 characters with a letter and a number.')).toBeVisible();

  await page.getByLabel('Full name').fill('Ayesha Khan');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill('StrongPass1');
  await page.getByLabel('Your main goal').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText('Welcome to GymVerse, Ayesha!')).toBeVisible();

  // The same email cannot be used twice.
  await page.getByRole('button', { name: 'Account menu for Ayesha Khan' }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await page.goto('/auth/register');
  await page.getByLabel('Full name').fill('Someone Else');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill('StrongPass1');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page).toHaveURL(/\/auth\/register/);
});

test('a wrong password shows an error and keeps the visitor signed out', async ({ page }) => {
  await page.goto('/auth/login');
  await page.getByLabel('Email', { exact: true }).fill('member@gymverse.demo');
  await page.getByLabel('Password', { exact: true }).fill('WrongPass1');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page).toHaveURL(/\/auth\/login/);
});

test('signed-out visitors are sent to sign in before the dashboard', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/auth\/login\?next=%2Fdashboard/);
});

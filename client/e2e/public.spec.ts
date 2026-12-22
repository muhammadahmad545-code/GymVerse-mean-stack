import { expect, test } from '@playwright/test';
import { signInAsDemo, unique } from './helpers';

test('a visitor sends a message from the contact page and the admin reads it', async ({ page }) => {
  const subject = `Opening hours on Eid ${unique()}`;
  await page.goto('/contact');

  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByText('Enter your name.')).toBeVisible();

  await page.getByLabel('Your name').fill('Bilal Ahmed');
  await page.getByLabel('Email', { exact: true }).fill('bilal@example.com');
  await page.getByLabel('Subject').fill(subject);
  await page.getByLabel('Message').fill('Will the gym be open on the first day of Eid, and at what times?');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByRole('heading', { name: 'Message sent' })).toBeVisible();

  await signInAsDemo(page, 'admin');
  await page.goto('/admin/messages');
  await expect(page.getByText(subject).first()).toBeVisible();
});

test('a visitor subscribes to the newsletter from the footer', async ({ page }) => {
  const email = `news.${unique()}@example.com`;
  await page.goto('/');
  const footer = page.getByRole('contentinfo');
  await footer.getByLabel('Email address').fill('not-an-email');
  await footer.getByRole('button', { name: 'Subscribe' }).click();
  await expect(footer.getByText('Enter a valid email address.')).toBeVisible();

  await footer.getByLabel('Email address').fill(email);
  await footer.getByRole('button', { name: 'Subscribe' }).click();
  await expect(footer.getByText('Subscribed! Check your inbox.')).toBeVisible();

  await footer.getByLabel('Email address').fill(email);
  await footer.getByRole('button', { name: 'Subscribe' }).click();
  await expect(footer.getByText('You are already subscribed.')).toBeVisible();
});

test('the main public pages show seeded content from the API', async ({ page }) => {
  const pages: [string, RegExp, string][] = [
    ['/programs', /Programs/, 'Eight weeks to your first pull-up'],
    ['/trainers', /Trainers/, 'Sana Javed'],
    ['/memberships', /Memberships/, 'Standard'],
  ];
  for (const [path, title, text] of pages) {
    await page.goto(path);
    await expect(page).toHaveTitle(title);
    await expect(page.getByText(text).first()).toBeVisible();
  }
  await page.goto('/this-page-does-not-exist');
  await expect(page.getByText('404', { exact: true })).toBeVisible();
  await expect(page).toHaveTitle(/Page not found/);
});

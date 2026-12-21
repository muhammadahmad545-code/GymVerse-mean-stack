import { expect, test } from '@playwright/test';
import { signInAsDemo, unique } from './helpers';

test('the demo trainer creates and publishes a program that visitors can see', async ({ page, browser }) => {
  const title = `Kettlebell basics ${unique()}`;
  await signInAsDemo(page, 'trainer');
  await page.goto('/studio/programs/new');

  // Publishing an empty program is refused with clear reasons.
  await page.getByRole('button', { name: 'Save and publish' }).click();
  await expect(page.getByText('Please fix these before saving:')).toBeVisible();
  await expect(page.getByText('Write a title of 5 to 90 characters.')).toBeVisible();

  await page.getByLabel('Title', { exact: true }).fill(title);
  await page.getByLabel('Summary').fill('Learn the swing, the goblet squat and the get-up in four weeks.');
  await page
    .getByLabel('Description')
    .fill('Three short sessions a week that teach safe kettlebell technique, then build strength and conditioning step by step.');
  await page.getByLabel('Category').selectOption({ index: 1 });
  await page.getByLabel('Level').selectOption({ index: 1 });
  await page.getByLabel('Weeks').fill('4');
  await page.getByLabel('Sessions a week').fill('1');

  await page.getByRole('button', { name: 'Add session' }).click();
  await page.locator('[id^="s-title-"]').first().fill('Swing practice');
  await page.getByRole('button', { name: 'Save and publish' }).click();

  await expect(page).toHaveURL(/\/studio\/programs$/);
  await expect(page.getByText(`"${title}" is published.`)).toBeVisible();

  // A signed-out visitor finds it in the public list.
  const visitor = await browser.newPage();
  await visitor.goto('/programs');
  await visitor.getByLabel(/Search/).first().fill('Kettlebell basics');
  await expect(visitor.getByRole('link', { name: title }).first()).toBeVisible();
  await visitor.close();
});

test('leaving an editor with unsaved typing asks first, in the site\'s own dialog', async ({ page }) => {
  await signInAsDemo(page, 'trainer');
  await page.goto('/studio/posts/new');
  await page.getByLabel('Title', { exact: true }).fill('A draft I have not saved');

  await page.getByRole('link', { name: 'Programs', exact: true }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Your unsaved changes will be lost.');
  await dialog.getByRole('button', { name: 'Keep it' }).click();
  await expect(page).toHaveURL(/\/studio\/posts\/new$/);
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('A draft I have not saved');

  await page.getByRole('link', { name: 'Programs', exact: true }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Leave without saving' }).click();
  await expect(page).toHaveURL(/\/programs$/);
});

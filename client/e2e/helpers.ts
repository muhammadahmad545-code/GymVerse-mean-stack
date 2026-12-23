import { Page, expect } from '@playwright/test';

export type Role = 'member' | 'trainer' | 'admin';

/** Signs in with the one-click demo account for a role, from the login page. */
export async function signInAsDemo(page: Page, role: Role): Promise<void> {
  await page.goto('/auth/login');
  await page.getByRole('button', { name: `Sign in as the demo ${role}` }).click();
  await expect(page.getByText(/^\s*Welcome back,/)).toBeVisible();
}

/** A unique value per test run, so tests can be run again against the same database. */
export const unique = (): string => `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;

import { expect, test } from '@playwright/test';
import { openState } from '../src/app/shared/open-state';

test('the plate calculator loads the right plates', async ({ page }) => {
  await page.goto('/plate-calculator');
  const slider = page.getByRole('slider', { name: 'Weight in kilograms' });
  await slider.fill('142.5');
  await expect(page.getByRole('img', { name: 'A 20 kg bar loaded to 142.5 kg. Each side: 25, 25, 10, 1.25 kg' })).toBeVisible();
  await page.getByRole('radio', { name: '15 kg bar' }).click();
  // The slider refuses 15 until its lower limit has moved down from the 20 kg bar.
  await expect(slider).toHaveAttribute('min', '15');
  await slider.fill('15');
  await expect(page.getByText('Just the bar')).toBeVisible();
  await expect(page.getByRole('button', { name: '2.5 kg less' })).toBeDisabled();
});

test('ticking a set starts the rest timer and is remembered', async ({ page }) => {
  await page.goto('/exercise-plans');
  await page.locator('a[href^="/exercise-plans/"]').first().click();
  const sets = page.getByRole('button', { name: /^Set \d+ of/ });
  const timer = page.getByRole('group', { name: 'Rest timer' });
  await sets.first().click();
  await expect(timer).toBeVisible();
  await expect(sets.first()).toHaveAttribute('aria-pressed', 'true');

  await page.reload();
  await expect(sets.first()).toHaveAttribute('aria-pressed', 'true');
  await sets.first().click();
  await expect(sets.first()).toHaveAttribute('aria-pressed', 'false');

  await sets.nth(1).click();
  await expect(timer).toBeVisible();
  await page.getByRole('button', { name: 'Clear my ticks' }).click();
  await expect(timer).toBeHidden();
  await expect(page.locator('.set-dot.done')).toHaveCount(0);
});

test('the rest timer reaches zero and says it is time to lift', async ({ page }) => {
  await page.clock.install();
  await page.goto('/exercise-plans');
  await page.locator('a[href^="/exercise-plans/"]').first().click();
  await page.getByRole('button', { name: /^Set \d+ of/ }).first().click();
  await expect(page.getByText('Rest', { exact: true })).toBeVisible();
  await page.clock.runFor(10 * 60_000);
  await expect(page.getByText('Time to lift')).toBeVisible();
});

test.describe('open now sign', () => {
  const hours = [
    { days: 'Monday to Saturday', time: '6:00 am to 11:00 pm' },
    { days: 'Sunday', time: '8:00 am to 2:00 pm' },
  ];
  // Lahore is five hours ahead of UTC. 21 December 2026 is a Monday.
  const at = (utc: string, h = hours) => openState(h, 'Asia/Karachi', new Date(utc))?.text;

  test('uses the gym time zone, day by day', () => {
    expect(at('2026-12-21T07:00:00Z')).toBe('Open now, until 11:00 pm');
    expect(at('2026-12-21T18:00:00Z')).toBe('Closed now, opens tomorrow at 6:00 am');
    expect(at('2026-12-20T22:30:00Z')).toBe('Closed now, opens at 6:00 am');
    expect(at('2026-12-20T10:00:00Z')).toBe('Closed now, opens tomorrow at 6:00 am');
  });

  test('handles late nights, split days, closed days and unreadable text', () => {
    expect(at('2026-12-21T20:00:00Z', [{ days: 'Every day', time: '6 pm to 2 am' }])).toBe('Open now, until 2:00 am');
    expect(at('2026-12-26T20:30:00Z', [{ days: 'Saturday', time: '6 pm to 2 am' }])).toBe('Open now, until 2:00 am');
    expect(at('2026-12-21T07:00:00Z', [{ days: 'Mon', time: '6 am to 11 am, 4 pm to 9 pm' }])).toBe('Closed now, opens at 4:00 pm');
    expect(at('2026-12-21T07:00:00Z', [{ days: 'Friday', time: '6 am to 9 am' }])).toBe('Closed now, opens on Friday at 6:00 am');
    expect(at('2026-12-21T07:00:00Z', [{ days: 'Every day', time: '24 hours' }])).toBe('Open now');
    expect(at('2026-12-21T07:00:00Z', [{ days: 'Every day', time: 'Ask at the desk' }])).toBeUndefined();
    expect(at('2026-12-21T07:00:00Z', [{ days: 'Public holidays', time: '6 am to 9 am' }])).toBeUndefined();
  });
});

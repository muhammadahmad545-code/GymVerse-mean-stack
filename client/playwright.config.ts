import { defineConfig, devices } from '@playwright/test';

/**
 * Browser tests for the whole site. Playwright starts its own API (in-memory MongoDB, fresh seed)
 * on port 3100 and the website on port 4310, so they never clash with `npm run dev:memory` / `npm start`.
 */
const API_PORT = 3100;
const WEB_PORT = 4310;
const ci = !!process.env['CI'];

export default defineConfig({
  testDir: './e2e',
  // The tests share one seeded database, so they run one at a time.
  workers: 1,
  fullyParallel: false,
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: ci ? [['github'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] }, testIgnore: /mobile\.spec\.ts/ },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: /mobile\.spec\.ts/ },
  ],
  webServer: [
    {
      command: 'npm run dev:memory',
      cwd: '../server',
      url: `http://localhost:${API_PORT}/api/health`,
      // The tests act as the shared demo accounts, so they may write here (on a live site they cannot).
      env: { PORT: String(API_PORT), CLIENT_URL: `http://localhost:${WEB_PORT}`, DEMO_WRITES: 'on' },
      timeout: 120_000,
      reuseExistingServer: false,
    },
    {
      command: `npx ng serve --configuration e2e --port ${WEB_PORT}`,
      url: `http://localhost:${WEB_PORT}`,
      timeout: 180_000,
      reuseExistingServer: false,
    },
  ],
});

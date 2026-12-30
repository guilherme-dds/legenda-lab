import { defineConfig } from '@playwright/test';

/** Tests the compiled desktop app. Needs `npm run app:build` first, and only runs on Windows. */
export default defineConfig({
  testDir: 'e2e',
  testMatch: 'app.spec.ts',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // The app allows a single window, so the tests take turns.
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
});

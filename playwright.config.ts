import { defineConfig } from '@playwright/test';

const PORT = 4183;

export default defineConfig({
  testDir: 'e2e',
  // That one runs in the desktop app (see playwright.app.config.ts).
  testIgnore: 'app.spec.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 2,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    // The Chromium that Playwright downloads cannot read or write H.264.
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
  },
  // The production build is what users get, so that is what is tested.
  webServer: {
    command: `npm run preview -- --port ${PORT} --strictPort`,
    port: PORT,
    reuseExistingServer: false,
  },
});

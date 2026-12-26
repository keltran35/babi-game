import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 40_000,
  fullyParallel: true,
  workers: 3,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4317',
    // Locally, E2E_CHANNEL=chrome uses the installed browser instead of a downloaded one.
    channel: process.env.E2E_CHANNEL,
    viewport: { width: 1180, height: 820 },
    hasTouch: true,
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
  },
  // Runs against the production build so the service worker is real.
  webServer: { // Always builds first, so the tests can never run against an old bundle.
    command: 'npm run build && npm run preview -- --strictPort', timeout: 90_000, url: 'http://localhost:4317', reuseExistingServer: false },
});

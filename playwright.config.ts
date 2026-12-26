import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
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
  // Runs against the production build so the service worker is real. Run `npm run build` first.
  webServer: { command: 'npm run preview -- --strictPort', url: 'http://localhost:4317', reuseExistingServer: false },
});

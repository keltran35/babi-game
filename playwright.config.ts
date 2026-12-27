import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  // CI machines draw without a graphics card, several times slower.
  timeout: process.env.CI ? 300_000 : 40_000,
  expect: { timeout: process.env.CI ? 20_000 : 5000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    baseURL: 'http://localhost:4317',
    // Locally, E2E_CHANNEL=chrome uses the installed browser instead of a downloaded one.
    channel: process.env.E2E_CHANNEL,
    viewport: { width: 1180, height: 820 },
    hasTouch: true,
    // E2E_SOFT=1 draws on the processor, as CI does: much slower.
    launchOptions: { args: ['--enable-unsafe-swiftshader', ...(process.env.E2E_SOFT ? ['--use-angle=swiftshader'] : [])] },
  },
  // Runs against the production build so the service worker is real.
  webServer: { // Always builds first, so the tests can never run against an old bundle.
    command: 'npm run build && npm run preview -- --strictPort', timeout: 90_000, url: 'http://localhost:4317', reuseExistingServer: false },
});

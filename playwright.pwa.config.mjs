import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  testMatch: 'pwa.spec.mjs',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 45000,
  reporter: 'list',

  use: {
    baseURL: 'http://127.0.0.1:5175',
    browserName: 'chromium',
    headless: true,
    serviceWorkers: 'allow',
    viewport: {
      width: 1280,
      height: 800
    },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure'
  },

  webServer: {
    command: 'node tools/pwa-preview.mjs',
    url: 'http://127.0.0.1:5175',
    reuseExistingServer: false,
    timeout: 30000
  }
});
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',

  fullyParallel: false,

  workers: 1,

  retries: 0,

  timeout: 20000,

  reporter: 'list',

  use: {
    baseURL: 'http://127.0.0.1:5174',

    browserName: 'chromium',

    headless: true,

    viewport: {
      width: 1280,
      height: 800
    },

    screenshot: 'only-on-failure',

    trace: 'retain-on-failure'
  },

  webServer: {
    env: { KANET_PORT: '5174' },
    command: 'node tools/server.mjs',

    url: 'http://127.0.0.1:5174',

    reuseExistingServer: false,

    timeout: 30000
  }
});
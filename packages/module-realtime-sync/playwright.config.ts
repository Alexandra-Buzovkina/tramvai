import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  fullyParallel: false,
  retries: 0,
  use: {
    headless: true,
    baseURL: 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'node ./e2e/ws-server.mjs',
      port: 8081,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: 'node ./e2e/static-server.mjs',
      port: 4173,
      reuseExistingServer: !process.env.CI,
    },
  ],
});

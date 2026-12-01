import fs from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

const systemChromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const useSystemChrome =
  process.platform === 'win32' && !process.env.CI && fs.existsSync(systemChromePath);

export default defineConfig({
  testDir: '.',
  testMatch: /.*\.spec\.ts/,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry'
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(useSystemChrome ? { channel: 'chrome' } : {})
      }
    }
  ],
  webServer: {
    command: 'pnpm --filter @deckforge/web dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
    timeout: 30000
  }
});

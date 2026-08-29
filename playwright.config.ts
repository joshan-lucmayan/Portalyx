import { defineConfig, devices } from '@playwright/test'

const PORT = 3100
const BASE_URL = `http://localhost:${PORT}`
const TEST_DB_URL = 'postgres://portalyx_test:portalyx_test@localhost:5432/portalyx_test'

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  globalSetup: './tests/e2e/global-setup.ts',
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
    {
      name: 'mobile',
      use: { ...devices['Pixel 5'] },
      testMatch: /responsive\.spec\.ts/,
    },
  ],
  webServer: {
    command: `node .output/server/index.mjs`,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      DATABASE_URL: TEST_DB_URL,
      APP_ORIGIN: BASE_URL,
      MAIL_DRIVER: 'console',
      EMAIL_VERIFICATION_REQUIRED: 'false',
      RATE_LIMIT_DISABLED: 'true',
      NODE_ENV: 'production',
      PORT: String(PORT),
      HOST: '0.0.0.0',
    },
  },
})

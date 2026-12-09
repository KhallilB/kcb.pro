import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  workers: process.env.CI ? 3 : undefined,
  timeout: 30_000,
  expect: {
    timeout: 8_000,
  },
  use: {
    baseURL: 'http://127.0.0.1:4173',
    headless: true,
  },
  projects: [
    { name: 'desktop', grepInvert: /@touch/ },
    {
      name: 'desktop-webkit',
      grepInvert: /@touch/,
      use: { browserName: 'webkit' },
    },
    {
      name: 'desktop-firefox',
      grepInvert: /@touch/,
      use: { browserName: 'firefox' },
    },
    {
      name: 'mobile',
      grep: /@touch/,
      use: {
        browserName: 'chromium',
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      },
    },
    { name: 'mobile-webkit', grep: /@touch/, use: { ...devices['iPhone 15'] } },
    {
      name: 'mobile-firefox',
      grep: /@touch/,
      use: {
        browserName: 'firefox',
        viewport: { width: 390, height: 844 },
        hasTouch: true,
      },
    },
  ],
  webServer: {
    command: 'bun run preview',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
    timeout: 120_000,
  },
})

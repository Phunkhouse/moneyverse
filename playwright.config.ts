import { defineConfig, devices } from '@playwright/test'
import {
  E2E_ENV,
  E2E_PART,
  E2E_PORT,
  E2E_STATE,
  E2E_STATE_IPHONE,
  E2E_URL,
} from './e2e/env.ts'

// End-to-end tests for the flows users depend on (AGENTS.md): quick add, Undo, edit, delete, and
// axe on every screen. They run against a production build on a separate database file. The files
// share users, so one server takes its tests one at a time; `pnpm e2e` runs several (scripts/e2e.ts).
export default defineConfig({
  testDir: 'e2e',
  outputDir: `test-results/${E2E_PART || 'all'}`,
  globalSetup: './e2e/global-setup.ts',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: E2E_URL,
    storageState: E2E_STATE,
    locale: 'en-GB',
    timezoneId: 'Europe/Prague',
    trace: 'retain-on-failure',
    // Requests a service worker answers bypass page.route(); offline-open.spec.ts allows it.
    serviceWorkers: 'block',
  },
  projects: [
    {
      name: 'phone',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 375, height: 812 },
        hasTouch: true,
      },
    },
    // Safari's engine on a touch phone, for the flows that open sheets (Subfloor's dialogs; its
    // consumer-rules.md asks for WebKit coverage of panels and dialogs). Its own invented user
    // with the same ledger, so it does not see what the phone run saved.
    {
      name: 'iphone',
      testMatch: [
        'quick-add.spec.ts',
        'month-values.spec.ts',
        'accounts.spec.ts',
        'offline-entry.spec.ts',
        'offline-open.spec.ts',
        'account-picture.spec.ts',
        'keyboard.spec.ts',
        'account-order.spec.ts',
        'old-addresses.spec.ts',
        'field-text.spec.ts',
        'narrow-charts.spec.ts',
        'csp.spec.ts',
      ],
      use: { ...devices['iPhone 13'], storageState: E2E_STATE_IPHONE },
    },
  ],
  webServer: {
    // A part of a split run finds the build made for all of them.
    command: `${E2E_PART ? '' : 'pnpm build && '}pnpm start --port ${E2E_PORT}`,
    url: `${E2E_URL}/sign-in`,
    env: E2E_ENV,
    reuseExistingServer: !process.env.CI && !E2E_PART,
    timeout: 240_000,
  },
})

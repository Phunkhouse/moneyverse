import { expectAccessible } from './axe.ts'
import { expect, test } from '@playwright/test'
import { E2E_STATE_CZECH, E2E_STATE_DESCRIPTIONS, E2E_URL } from './env.ts'

// Automated accessibility checks (axe, WCAG 2.1 A and AA) on every screen, phone and desktop.

const screens = [
  '/',
  '/accounts',
  '/categories',
  '/transactions',
  '/plan',
  '/charts',
  '/data',
  '/settings',
  '/settings/appearance',
  '/settings/language',
  '/settings/currency',
  '/settings/month',
  '/settings/devices',
  // Someone else's or a deleted account: the "not found" screen inside the app.
  '/accounts/neexistuje',
  // An address the app does not have.
  '/nic-tu-neni',
]

// Without a session: sign-in, and an invite with and without its token.
const signedOut = [
  { path: '/sign-in', shows: 'Sign in with a passkey' },
  { path: '/invite#ukazkovy-token', shows: 'Create passkey' },
  { path: '/invite', shows: 'The invitation link is incomplete.' },
]

function signedOutTests() {
  test.describe('signed out', () => {
    test.use({ storageState: { cookies: [], origins: [] } })

    for (const { path, shows } of signedOut) {
      test(`${path} has no axe violations`, async ({ page }) => {
        await page.goto(path)
        await expect(page.getByText(shows)).toBeVisible()
        await expectAccessible(page)
      })
    }
  })
}

// An account's page and the two sheets, for every size and theme below.
function sheetTests() {
  test("an account's page has no axe violations", async ({ page }) => {
    await page.goto('/accounts')
    await page.getByRole('link', { name: /Běžný účet/ }).click()
    await expect(
      page.getByRole('heading', { level: 1, name: 'Běžný účet' }),
    ).toBeVisible()
    await page.waitForLoadState('networkidle')
    await expectAccessible(page)
  })

  test('the monthly values sheet has no axe violations', async ({ page }) => {
    await page.goto('/accounts')
    await page.getByRole('button', { name: /^Enter/ }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expectAccessible(page)
  })

  test('the quick add sheet has no axe violations', async ({ page }) => {
    await page.goto('/')
    const add = page
      .getByRole('navigation')
      .getByRole('button', { name: 'Add transaction' })
    await expect(add).not.toHaveAttribute('aria-disabled', 'true')
    await add.click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expectAccessible(page)
  })
}

for (const width of [375, 1280]) {
  test.describe(`${width} px`, () => {
    test.use({ viewport: { width, height: 900 } })

    for (const path of screens) {
      test(`${path} has no axe violations`, async ({ page }) => {
        await page.goto(path)
        await page.waitForLoadState('networkidle')
        await expectAccessible(page)
      })
    }

    sheetTests()
    signedOutTests()
  })
}

test.describe('dark theme', () => {
  test.use({ colorScheme: 'dark', viewport: { width: 375, height: 900 } })

  for (const path of screens) {
    test(`${path} has no axe violations`, async ({ page }) => {
      await page.goto(path)
      await page.waitForLoadState('networkidle')
      await expectAccessible(page)
    })
  }

  sheetTests()
  signedOutTests()
})

// Names and labels are other words in Czech; colours and layout are the same, so once is enough.
test.describe('in Czech', () => {
  test.use({
    storageState: E2E_STATE_CZECH,
    viewport: { width: 375, height: 900 },
  })
  test.beforeEach(({ context }) =>
    context.addCookies([{ name: 'mv-lang', value: 'cs', url: E2E_URL }]),
  )

  for (const path of [
    ...screens,
    '/plan?view=calendar',
    '/plan?view=forecasts',
  ])
    test(`${path} has no axe violations`, async ({ page }) => {
      await page.goto(path)
      await page.waitForLoadState('networkidle')
      await expect(page.locator('html')).toHaveAttribute('lang', 'cs')
      await expectAccessible(page)
    })

  test('the quick add sheet has no axe violations', async ({ page }) => {
    await page.goto('/')
    const add = page
      .getByRole('navigation')
      .getByRole('button', { name: 'Přidat transakci' })
    await expect(add).not.toHaveAttribute('aria-disabled', 'true')
    await add.click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expectAccessible(page)
  })
})

// MON-149: on a phone the page's title is the only heading above a setting's parts.
for (const width of [390, 1280]) {
  test.describe(`headings at ${width} px`, () => {
    test.use({ viewport: { width, height: 844 } })

    for (const path of ['/settings/language', '/settings/devices', '/data'])
      test(`${path} skips no heading level`, async ({ page }) => {
        await page.goto(path)
        await page.waitForLoadState('networkidle')
        await expectAccessible(page, { bestPractices: true })
      })
  })
}

// MON-149: the row with the categories' icons once made the page wider than the screen.
for (const [lang, categories] of [
  ['en', 'Categories'],
  ['cs', 'Kategorie'],
] as const) {
  test.describe(`the narrowest phone (${lang})`, () => {
    // A user with three categories and no language chosen.
    test.use({
      storageState: E2E_STATE_DESCRIPTIONS,
      viewport: { width: 320, height: 700 },
    })

    test('Settings does not scroll sideways', async ({ page, context }) => {
      await context.addCookies([{ name: 'mv-lang', value: lang, url: E2E_URL }])
      await page.goto('/settings')
      const row = page.getByRole('link', { name: categories, exact: true })
      // Its own icon, three categories' and the chevron.
      await expect(row.locator('svg')).toHaveCount(5)
      await page.waitForLoadState('networkidle')
      const widths = await page.evaluate(() => ({
        page: document.documentElement.scrollWidth - window.innerWidth,
        cut: [...document.querySelectorAll('nav li, nav li > a')].filter(
          (e) => e.checkVisibility() && e.scrollWidth > e.clientWidth,
        ).length,
      }))
      expect(widths).toEqual({ page: 0, cut: 0 })
    })
  })
}

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 812 } })

  test('Grafy does not scroll sideways', async ({ page }) => {
    await page.goto('/charts')
    await expect(
      page.getByRole('group', { name: 'Income and spending' }),
    ).toBeVisible()
    // The charts' hidden tables once made the page wider than the screen.
    const extra = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    )
    expect(extra).toBeLessThanOrEqual(0)
  })
})

test.describe('signed out', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test('the app leads to sign-in', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveURL(/\/sign-in$/)
  })
})

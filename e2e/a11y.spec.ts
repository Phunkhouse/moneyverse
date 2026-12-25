import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { E2E_STATE_CZECH, E2E_URL } from './env.ts'

// Automated accessibility checks (axe, WCAG 2.1 A and AA) on every screen, phone and desktop.

// Opening animations have ended. Scroll-driven ones, such as the fades at the ends of a
// segmented row (Subfloor), follow scrolling and never end, and so does the spinner every
// Subfloor button keeps hidden for when it is busy: both are left out.
const settled = () =>
  document
    .getAnimations()
    .every(
      (a) =>
        a.timeline !== document.timeline ||
        a.effect?.getTiming().iterations === Infinity ||
        a.playState !== 'running',
    )

async function expectNoViolations(page: Page) {
  // A button's colours fade in on a busy computer long enough to be measured halfway.
  await page.waitForFunction(settled)
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    // The Next.js development indicator is not part of the app; production builds have none.
    .exclude('nextjs-portal')
    .analyze()
  const summary = results.violations.map(
    (v) =>
      `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
  )
  expect(summary).toEqual([])
}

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
        await expectNoViolations(page)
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
    await expectNoViolations(page)
  })

  test('the monthly values sheet has no axe violations', async ({ page }) => {
    await page.goto('/accounts')
    await page.getByRole('button', { name: /^Enter/ }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.waitForFunction(settled)
    await expectNoViolations(page)
  })

  test('the quick add sheet has no axe violations', async ({ page }) => {
    await page.goto('/')
    const add = page
      .getByRole('navigation')
      .getByRole('button', { name: 'Add transaction' })
    await expect(add).not.toHaveAttribute('aria-disabled', 'true')
    await add.click()
    await expect(page.getByRole('dialog')).toBeVisible()
    // Contrast is measured on the settled sheet, not halfway through its opening animation.
    await page.waitForFunction(settled)
    await expectNoViolations(page)
  })
}

for (const width of [375, 1280]) {
  test.describe(`${width} px`, () => {
    test.use({ viewport: { width, height: 900 } })

    for (const path of screens) {
      test(`${path} has no axe violations`, async ({ page }) => {
        await page.goto(path)
        await page.waitForLoadState('networkidle')
        await expectNoViolations(page)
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
      await expectNoViolations(page)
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

  for (const path of [...screens, '/plan?view=calendar'])
    test(`${path} has no axe violations`, async ({ page }) => {
      await page.goto(path)
      await page.waitForLoadState('networkidle')
      await expect(page.locator('html')).toHaveAttribute('lang', 'cs')
      await expectNoViolations(page)
    })

  test('the quick add sheet has no axe violations', async ({ page }) => {
    await page.goto('/')
    const add = page
      .getByRole('navigation')
      .getByRole('button', { name: 'Přidat transakci' })
    await expect(add).not.toHaveAttribute('aria-disabled', 'true')
    await add.click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.waitForFunction(settled)
    await expectNoViolations(page)
  })
})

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

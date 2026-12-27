import { expect, test, type Page } from '@playwright/test'

// While a screen's data loads, its place is held by Subfloor's Skeleton, read out once.
// Without JavaScript the streamed content never replaces the fallback, so it can be checked at
// rest; with it, nothing busy is left once the content is there.
const screens = [
  { path: '/', title: 'Overview', headings: [] },
  { path: '/plan', title: 'Plan', headings: [] },
  { path: '/settings/currency', title: 'Currency for totals', headings: [] },
  { path: '/settings/month', title: 'Your month', headings: [] },
  { path: '/settings/devices', title: 'Devices and passkeys', headings: [] },
  { path: '/accounts', title: 'Accounts', headings: [] },
  // The skeleton shows before the account is looked up, so any id will do.
  { path: '/accounts/nacitani', title: 'Account', headings: [] },
  // Both cards are always there, so their headings are real from the start.
  {
    path: '/categories',
    title: 'Categories',
    headings: ['Spending', 'Income'],
  },
  { path: '/transactions', title: 'Transactions', headings: [] },
  { path: '/charts', title: 'Charts', headings: [] },
]

/** The loading shapes without the kit's corners: 12 px at the least, and lines fully round (MON-98). */
const squareShapes = (page: Page) =>
  page.evaluate(() => {
    const boxes = [...document.querySelectorAll('.sf-skeleton__box')]
    const lines = [...document.querySelectorAll('.sf-skeleton__line')]
    if (boxes.length + lines.length === 0) return ['no shapes at all']
    const radius = (el: Element, part?: string) =>
      getComputedStyle(el, part).borderTopLeftRadius
    return [
      ...boxes.filter((el) => {
        const value = radius(el)
        return !(value.endsWith('%') || parseFloat(value) >= 12)
      }),
      ...lines.filter((el) => parseFloat(radius(el, '::before')) < 99),
    ].map((el) => el.className)
  })

test.describe('before the data arrives', () => {
  test.use({ javaScriptEnabled: false })

  for (const { path, title, headings } of screens) {
    test(`${path} shows a skeleton`, async ({ page }) => {
      await page.goto(path)
      await expect(
        page.getByRole('heading', { level: 1, name: title }),
      ).toBeVisible()
      const main = page.getByRole('main')
      // Settings' list is in the page too, but not in view on a phone.
      const busy = main.locator('[aria-busy="true"]').filter({ visible: true })
      await expect(busy.first()).toBeVisible()
      await expect(main.getByText('Loading…')).toHaveCount(1)
      for (const name of headings)
        await expect(main.getByRole('heading', { name })).toBeVisible()
      expect(await squareShapes(page)).toEqual([])
    })
  }
})

for (const path of ['/accounts', '/categories', '/transactions', '/charts']) {
  test(`${path} replaces the skeleton with its content`, async ({ page }) => {
    await page.goto(path)
    const main = page.getByRole('main')
    await expect(
      main.getByText('Jídlo').or(main.getByText('Karta')).first(),
    ).toBeVisible()
    await expect(main.locator('[aria-busy="true"]')).toHaveCount(0)
  })
}

// In the app the address is known at once, so each view of Plan has its own shape, and the switch is
// already there. The test's user has no budgets, so Overview still offers to set both up.
for (const { link, view, budgets } of [
  { link: /^Set budgets/, view: 'Budgets', budgets: true },
  { link: /^Add recurring payments/, view: 'Calendar', budgets: false },
]) {
  test(`Plan opened on ${view} waits in the shape of it`, async ({ page }) => {
    await page.goto('/')
    const main = page.getByRole('main')
    const to = main.getByRole('link', { name: link })
    await expect(to).toBeVisible()
    // What the page needs before the click may come; its data waits.
    let release = () => {}
    const released = new Promise<void>((resolve) => (release = resolve))
    await page.waitForLoadState('networkidle')
    await page.route(/\/plan/, async (route) => {
      await released
      await route.continue()
    })

    await to.click()
    await expect(main.getByRole('radio', { name: view })).toBeChecked()
    await expect(main.getByText('Loading…')).toHaveCount(1)
    // Seven days a week, or a bar for each budget.
    const shapes = main.locator('[aria-busy="true"]')
    await expect(shapes.locator('[class*="weekday"]')).toHaveCount(
      budgets ? 0 : 7,
    )
    expect(await squareShapes(page)).toEqual([])

    release()
    await expect(
      budgets
        ? main.getByRole('heading', { name: /budget$/ }).first()
        : main.getByRole('button', { name: 'Add payment' }),
    ).toBeVisible()
    await expect(main.locator('[aria-busy="true"]')).toHaveCount(0)
  })
}

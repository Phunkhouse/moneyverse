import { expect, test } from '@playwright/test'

// The app shell: a dock of icons that floats at the bottom of a phone, a header from 760 px.

const tabs = [
  { name: 'Overview', path: '/' },
  { name: 'Transactions', path: '/transactions' },
  { name: 'Accounts', path: '/accounts' },
  { name: 'Plan', path: '/plan' },
  { name: 'Charts', path: '/charts' },
]

for (const width of [360, 375, 760, 900, 1440]) {
  test.describe(`${width} px`, () => {
    test.use({ viewport: { width, height: 812 } })

    test('every tab opens its screen and is marked as the current one', async ({
      page,
    }) => {
      await page.goto('/categories')
      const nav = page.getByRole('navigation', { name: 'Main navigation' })
      for (const { name, path } of tabs) {
        const link = nav.getByRole('link', { name, exact: true })
        await link.click()
        await expect(page).toHaveURL(path)
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(name)
        await expect(link).toHaveAttribute('aria-current', 'page')
        await expect(nav.locator('[aria-current]')).toHaveCount(1)
        // The current one is filled, and each is large enough to tap.
        await expect(link).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
        const size = await link.boundingBox()
        expect(Math.min(size!.width, size!.height)).toBeGreaterThanOrEqual(44)
        const extra = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        )
        expect(extra, `${path} scrolls sideways`).toBeLessThanOrEqual(0)
      }
    })

    test('the bar stays in its place, also after scrolling, and nothing ends under it', async ({
      page,
    }) => {
      await page.goto('/')
      await expect(
        page.getByRole('main').getByRole('heading').first(),
      ).toBeVisible()
      await page.evaluate(() => window.scrollTo(0, 300))
      const nav = page.getByRole('navigation')
      const box = (await nav.boundingBox())!
      if (width >= 760) {
        expect(box).toMatchObject({ x: 0, y: 0, width })
        return
      }
      // It floats: 16 px from the sides and 18 px from the bottom.
      expect(box).toMatchObject({ x: 16, width: width - 32 })
      expect(box.y + box.height).toBe(812 - 18)
      const add = await nav.getByRole('button').boundingBox()
      expect(add).toMatchObject({ width: 62, height: 62 })
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
      const last = page.getByRole('main').locator(':scope > *').last()
      const end = (await last.boundingBox())!
      expect(end.y + end.height).toBeLessThan(box.y)
    })
  })
}

// The page is prepared under the language's own path, which must not hide where one is (ADR 0016).
test('a page opened by its address marks its tab', async ({ page }) => {
  for (const { name, path } of tabs) {
    await page.goto(path)
    const nav = page.getByRole('navigation', { name: 'Main navigation' })
    await expect(nav.locator('[aria-current="page"]')).toHaveText(name)
  }
})

test('an account’s page marks Accounts', async ({ page }) => {
  await page.goto('/accounts')
  await page.getByRole('main').locator('a[href^="/accounts/"]').first().click()
  await expect(page).toHaveURL(/\/accounts\/[0-9a-z-]+$/)
  const nav = page.getByRole('navigation', { name: 'Main navigation' })
  await expect(nav.locator('[aria-current="page"]')).toHaveText('Accounts')
})

test.describe('with a mouse', () => {
  // The suite's projects are touch screens, where nothing hovers.
  test.use({ hasTouch: false, viewport: { width: 1280, height: 812 } })

  test('in the header an icon shows its name on hover and on keyboard focus', async ({
    page,
  }) => {
    await page.goto('/')
    const nav = page.getByRole('navigation')
    const plan = nav.getByText('Plan', { exact: true })
    const accounts = nav.getByText('Accounts', { exact: true })
    const add = nav.getByText('Add transaction', { exact: true })
    await expect(plan).toHaveCSS('opacity', '0')
    await nav.getByRole('link', { name: 'Accounts', exact: true }).focus()
    await page.keyboard.press('Tab')
    await expect(plan).toHaveCSS('opacity', '1')
    await expect(accounts).toHaveCSS('opacity', '0')
    await nav.getByRole('button', { name: 'Add transaction' }).hover()
    await expect(add).toHaveCSS('opacity', '1')
  })
})

for (const width of [375, 1280]) {
  test(`the gear opens Nastavení, with Kategorie and Data below it, at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 812 })
    const top = page.getByRole('banner')
    const main = page.getByRole('main')
    const title = page.getByRole('heading', { level: 1 })
    // In the header, or on a phone in the screen's own top row; only one of them at a time.
    const gear = page.getByRole('link', { name: 'Settings', exact: true })
    await page.goto('/accounts')
    await gear.click()
    await expect(page).toHaveURL('/settings')
    await expect(gear).toHaveAttribute('aria-current', 'page')
    await expect(main.getByRole('button', { name: 'Sign out' })).toBeVisible()
    for (const name of ['Categories', 'Data']) {
      await main.getByRole('link', { name: new RegExp(`^${name}`) }).click()
      await expect(title).toHaveText(name)
      await top.getByRole('link', { name: 'Back to Settings' }).click()
      await expect(title).toHaveText('Settings')
    }
  })
}

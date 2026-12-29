import { expect, test } from '@playwright/test'
import { E2E_STATE_ENGLISH } from './env.ts'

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

test.describe('links into Plan', () => {
  test.use({ storageState: E2E_STATE_ENGLISH })

  // Next keeps a visited page's state, so Plan came back with the view it had before (MON-99).
  test('open the view they name, whichever Plan showed last', async ({
    page,
  }) => {
    const main = page.getByRole('main')
    const view = (name: string) => main.getByRole('radio', { name })
    const tab = (name: string) =>
      page
        .getByRole('navigation', { name: 'Main navigation' })
        .getByRole('link', { name, exact: true })
    const follow = async (name: 'Calendar' | 'Budgets') => {
      await tab('Overview').click()
      // A card's title is the link, and says where it leads (MON-129).
      await main
        .getByRole('link', {
          name: name === 'Calendar' ? /Calendar$/ : /Budgets$/,
        })
        .click()
      await expect(page).toHaveURL(
        name === 'Calendar' ? '/plan?view=calendar' : '/plan',
      )
      await expect(view(name)).toBeChecked()
    }

    await page.goto('/plan')
    await expect(view('Budgets')).toBeChecked()
    await follow('Calendar')
    await follow('Budgets')

    // The same after switching on Plan itself, and with its own tab.
    await view('Calendar').check()
    await expect(page).toHaveURL('/plan?view=calendar')
    await follow('Budgets')
    await view('Calendar').check()
    await tab('Overview').click()
    await tab('Plan').click()
    await expect(view('Budgets')).toBeChecked()
    await page.reload()
    await expect(view('Budgets')).toBeChecked()
  })

  test('Plan follows its address when left at once after a choice (MON-143)', async ({
    page,
  }) => {
    const view = (name: string) =>
      page.getByRole('main').getByRole('radio', { name })
    const tab = (name: string) =>
      page
        .getByRole('navigation', { name: 'Main navigation' })
        .getByRole('link', { name, exact: true })
    await page.goto('/plan')
    await expect(view('Budgets')).toBeChecked()

    // Both taps before the page has drawn the first one's address: quicker than Playwright can tap.
    const overview = await tab('Overview').elementHandle()
    await view('Calendar').evaluate((calendar, link) => {
      ;(calendar as HTMLElement).click()
      ;(link as HTMLElement).click()
    }, overview)
    await expect(
      page.getByRole('heading', { level: 1, name: 'Overview' }),
    ).toBeVisible()
    await tab('Plan').click()
    await expect(page).toHaveURL('/plan')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Plan')
    await expect(view('Budgets')).toBeChecked()

    // A choice still shows, and stays after a reload.
    await view('Calendar').check()
    await expect(page).toHaveURL('/plan?view=calendar')
    await expect(view('Calendar')).toBeChecked()
    await page.reload()
    await expect(view('Calendar')).toBeChecked()
  })
})

for (const width of [375, 1280])
  test(`the header’s logo opens Overview, at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 812 })
    await page.goto('/accounts')
    const logo = page.getByRole('link', { name: 'moneyverse, Overview' })
    if (width < 760) {
      await expect(logo).toBeHidden()
      return
    }
    await logo.click()
    await expect(page).toHaveURL('/')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Overview')
  })

test('a screen’s subtitle shows on a computer only', async ({ page }) => {
  const line = page.getByText('Budgets, payments and forecasts')
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/plan')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Plan')
  await expect(line).toBeHidden()
  await page.setViewportSize({ width: 1280, height: 812 })
  await expect(line).toBeVisible()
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
    const main = page.getByRole('main')
    const title = page.getByRole('heading', { level: 1 })
    // In the header, or on a phone in the screen's own top row; only one of them at a time.
    const gear = page.getByRole('link', { name: 'Settings', exact: true })
    await page.goto('/accounts')
    await gear.click()
    await expect(page).toHaveURL('/settings')
    await expect(gear).toHaveAttribute('aria-current', 'page')
    await expect(main.getByRole('button', { name: 'Sign out' })).toBeVisible()
    const beside = width > 760
    for (const name of [
      'Appearance',
      'Language',
      'Currency for totals',
      'Your month',
      'Categories',
      'Data',
    ]) {
      const link = main.getByRole('link', { name: new RegExp(`^${name}`) })
      await link.click()
      // Beside the list on a computer; a screen of its own, with the way back, on a phone.
      await expect(
        page.getByRole('heading', { level: beside ? 2 : 1, name, exact: true }),
      ).toBeVisible()
      await expect(page).toHaveTitle(`${name} · moneyverse`)
      await expect(gear).toHaveAttribute('aria-current', 'page')
      if (beside) await expect(link).toHaveAttribute('aria-current', 'page')
      else {
        await expect(link).toBeHidden()
        await page.getByRole('link', { name: 'Back to Settings' }).click()
      }
      await expect(title).toHaveText('Settings')
    }
  })
}

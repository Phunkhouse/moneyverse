import { expect, test } from '@playwright/test'

// The app shell: a bar of icons at the bottom of a phone, a header at the top from 760 px.

const tabs = [
  { name: 'Overview', path: '/' },
  { name: 'Accounts', path: '/accounts' },
  { name: 'Plan', path: '/plan' },
  { name: 'Charts', path: '/charts' },
]

for (const width of [375, 760, 900, 1440]) {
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
        const extra = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        )
        expect(extra, `${path} scrolls sideways`).toBeLessThanOrEqual(0)
      }
    })

    test('the bar is at its edge of the screen, also after scrolling', async ({
      page,
    }) => {
      await page.goto('/')
      await expect(
        page.getByRole('main').getByRole('heading').first(),
      ).toBeVisible()
      await page.evaluate(() => window.scrollTo(0, 300))
      const box = await page.getByRole('navigation').boundingBox()
      expect(box?.width).toBe(width)
      if (width < 760) expect(box!.y + box!.height).toBe(812)
      else expect(box?.y).toBe(0)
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

test('Přehled on a phone: the top bar adds a transaction and opens the list', async ({
  page,
}) => {
  await page.goto('/')
  const top = page.getByRole('banner')
  const add = top.getByRole('button', { name: 'Add transaction' })
  await expect(add).not.toHaveAttribute('aria-disabled', 'true')
  await add.click()
  const sheet = page.getByRole('dialog', { name: 'New transaction' })
  await expect(sheet).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
  await top.getByRole('link', { name: 'All transactions' }).click()
  await expect(page).toHaveURL('/transactions')
})

for (const width of [375, 1280]) {
  test(`the gear opens Nastavení, with Kategorie and Data below it, at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 812 })
    const top = page.getByRole('banner')
    const main = page.getByRole('main')
    const title = page.getByRole('heading', { level: 1 })
    await page.goto('/accounts')
    await top.getByRole('link', { name: 'Settings', exact: true }).click()
    await expect(page).toHaveURL('/settings')
    await expect(
      top.getByRole('link', { name: 'Settings', exact: true }),
    ).toHaveCount(0)
    await expect(main.getByRole('button', { name: 'Sign out' })).toBeVisible()
    for (const name of ['Categories', 'Data']) {
      await main.getByRole('link', { name: new RegExp(`^${name}`) }).click()
      await expect(title).toHaveText(name)
      await top.getByRole('link', { name: 'Back to Settings' }).click()
      await expect(title).toHaveText('Settings')
    }
  })
}

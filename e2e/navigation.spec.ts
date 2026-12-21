import { expect, test } from '@playwright/test'

// The app shell: a bar of icons at the bottom of a phone, a header at the top from 760 px.

const tabs = [
  { name: 'Přehled', path: '/' },
  { name: 'Účty', path: '/ucty' },
  { name: 'Plán', path: '/plan' },
  { name: 'Grafy', path: '/grafy' },
]

for (const width of [375, 760, 900, 1440]) {
  test.describe(`${width} px`, () => {
    test.use({ viewport: { width, height: 812 } })

    test('every tab opens its screen and is marked as the current one', async ({
      page,
    }) => {
      await page.goto('/kategorie')
      const nav = page.getByRole('navigation', { name: 'Hlavní navigace' })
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
        page.getByRole('heading', { name: 'Nastavení' }),
      ).toBeVisible()
      await page.evaluate(() => window.scrollTo(0, 300))
      const box = await page.getByRole('navigation').boundingBox()
      expect(box?.width).toBe(width)
      if (width < 760) expect(box!.y + box!.height).toBe(812)
      else expect(box?.y).toBe(0)
    })
  })
}

test('Přehled on a phone: the top bar adds a transaction and opens the list', async ({
  page,
}) => {
  await page.goto('/')
  const top = page.getByRole('banner')
  const add = top.getByRole('button', { name: 'Přidat transakci' })
  await expect(add).not.toHaveAttribute('aria-disabled', 'true')
  await add.click()
  const sheet = page.getByRole('dialog', { name: 'Nová transakce' })
  await expect(sheet).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
  await top.getByRole('link', { name: 'Všechny transakce' }).click()
  await expect(page).toHaveURL('/transakce')
})

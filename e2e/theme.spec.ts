import { expect, test } from '@playwright/test'

// The theme choice is Subfloor's (ADR 0007): the top bar's menu and the Vzhled row on Přehled
// set the same choice, it is kept per device, and the page is drawn in it from the first paint.
test.use({ colorScheme: 'light' })

test('a theme chosen in the top bar holds after a reload and shows in the Vzhled row', async ({
  page,
}) => {
  await page.goto('/')
  const html = page.locator('html')
  const row = page.getByRole('radiogroup', { name: 'Vzhled' })
  await expect(row.getByRole('radio', { name: 'Podle systému' })).toBeChecked()

  await page.locator('header').getByRole('button', { name: 'Vzhled' }).click()
  const menu = page.getByRole('menu', { name: 'Vzhled' })
  await expect(
    menu.getByRole('menuitemradio', { name: 'Podle systému' }),
  ).toHaveAttribute('aria-checked', 'true')
  await menu.getByRole('menuitemradio', { name: 'Tmavý' }).click()

  await expect(html).toHaveAttribute('data-theme', 'dark')
  await expect(row.getByRole('radio', { name: 'Tmavý' })).toBeChecked()

  // The early script applies the stored choice before the page is drawn: the theme is already
  // on <html> when the parser first adds <body>.
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      if (!document.body) return
      document.documentElement.dataset.themeAtBody =
        document.documentElement.dataset.theme ?? 'none'
      observer.disconnect()
    }).observe(document, { childList: true, subtree: true })
  })
  await page.reload()
  await expect(html).toHaveAttribute('data-theme-at-body', 'dark')
  await expect(row.getByRole('radio', { name: 'Tmavý' })).toBeChecked()

  // Back to the device's theme from the row: nothing is stored, and the menu follows.
  await row.getByRole('radio', { name: 'Podle systému' }).check()
  await expect(html).not.toHaveAttribute('data-theme')
  expect(await page.evaluate(() => localStorage.getItem('mv-theme'))).toBeNull()
  await page.locator('header').getByRole('button', { name: 'Vzhled' }).click()
  await expect(
    menu.getByRole('menuitemradio', { name: 'Podle systému' }),
  ).toHaveAttribute('aria-checked', 'true')
})

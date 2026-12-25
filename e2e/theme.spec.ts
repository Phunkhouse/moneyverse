import { expect, test } from '@playwright/test'

// The theme choice is Subfloor's (ADR 0007): Nastavení sets it, it is kept per device, and every
// page is drawn in it from the first paint.
test.use({ colorScheme: 'light' })

test('a theme chosen in Nastavení holds on every screen and after a reload', async ({
  page,
}) => {
  await page.goto('/settings/appearance')
  const html = page.locator('html')
  const row = page.getByRole('radiogroup', { name: 'Appearance' })
  await expect(row.getByRole('radio', { name: 'System' })).toBeChecked()
  await row.getByRole('radio', { name: 'Dark' }).check()
  await expect(html).toHaveAttribute('data-theme', 'dark')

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
  await page.goto('/')
  await expect(html).toHaveAttribute('data-theme-at-body', 'dark')
  await page.goto('/settings/appearance')
  await expect(html).toHaveAttribute('data-theme-at-body', 'dark')
  await expect(row.getByRole('radio', { name: 'Dark' })).toBeChecked()

  // Back to the device's theme: nothing is stored.
  await row.getByRole('radio', { name: 'System' }).check()
  await expect(html).not.toHaveAttribute('data-theme')
  expect(await page.evaluate(() => localStorage.getItem('mv-theme'))).toBeNull()
})

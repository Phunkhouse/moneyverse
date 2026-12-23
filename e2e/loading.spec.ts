import { expect, test } from '@playwright/test'

// While a screen's data loads, its place is held by Subfloor's Skeleton, read out once in Czech.
// Without JavaScript the streamed content never replaces the fallback, so it can be checked at
// rest; with it, nothing busy is left once the content is there.
const screens = [
  { path: '/ucty', title: 'Accounts', headings: [] },
  // The skeleton shows before the account is looked up, so any id will do.
  { path: '/ucty/nacitani', title: 'Account', headings: [] },
  // Both cards are always there, so their headings are real from the start.
  { path: '/kategorie', title: 'Categories', headings: ['Spending', 'Income'] },
  { path: '/transakce', title: 'Transactions', headings: [] },
  { path: '/grafy', title: 'Charts', headings: [] },
]

test.describe('before the data arrives', () => {
  test.use({ javaScriptEnabled: false })

  for (const { path, title, headings } of screens) {
    test(`${path} shows a skeleton`, async ({ page }) => {
      await page.goto(path)
      await expect(
        page.getByRole('heading', { level: 1, name: title }),
      ).toBeVisible()
      const main = page.getByRole('main')
      await expect(main.locator('[aria-busy="true"]').first()).toBeVisible()
      await expect(main.getByText('Loading…')).toHaveCount(1)
      for (const name of headings)
        await expect(main.getByRole('heading', { name })).toBeVisible()
    })
  }
})

for (const path of ['/ucty', '/kategorie', '/transakce', '/grafy']) {
  test(`${path} replaces the skeleton with its content`, async ({ page }) => {
    await page.goto(path)
    const main = page.getByRole('main')
    await expect(
      main.getByText('Jídlo').or(main.getByText('Karta')).first(),
    ).toBeVisible()
    await expect(main.locator('[aria-busy="true"]')).toHaveCount(0)
  })
}

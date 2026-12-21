import { expect, test } from '@playwright/test'
import { E2E_STATE_CURRENCY } from './env.ts'

// Archived accounts and categories fold away in Subfloor's Disclosure: closed at first, with
// the count after the title, and opened by its row. The invented user from global-setup.ts has one
// of each.
test.use({ storageState: E2E_STATE_CURRENCY })

for (const [path, archived] of [
  ['/ucty', 'Stará karta'],
  ['/kategorie', 'Kino'],
] as const) {
  test(`archived items on ${path} open from their folded row`, async ({
    page,
  }) => {
    await page.goto(path)
    const section = page
      .getByRole('group')
      .filter({ hasText: /^Archivované\s*1/ })
    await expect(section).toBeVisible()
    await expect(section.getByText(archived)).toBeHidden()

    await section.getByText('Archivované').click()
    await expect(section.getByText(archived)).toBeVisible()
  })
}

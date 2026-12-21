import { expect, test } from '@playwright/test'
import { E2E_STATE_CURRENCY } from './env.ts'

// Archived accounts and categories fold away in Subfloor's Disclosure: closed at first, with
// the count after the title, and opened by its row. The invented user from global-setup.ts has
// two such accounts and one category.
test.use({ storageState: E2E_STATE_CURRENCY })

for (const [path, archived, count] of [
  ['/ucty', 'Stará karta', 2],
  ['/kategorie', 'Kino', 1],
] as const) {
  test(`archived items on ${path} open from their folded row`, async ({
    page,
  }) => {
    await page.goto(path)
    const section = page
      .getByRole('group')
      .filter({ hasText: new RegExp(`^Archivované\\s*${count}`) })
    await expect(section).toBeVisible()
    await expect(section.getByText(archived)).toBeHidden()

    await section.getByText('Archivované').click()
    await expect(section.getByText(archived)).toBeVisible()
  })
}

import { expect, test, type Page } from '@playwright/test'
import { formatsFor } from '../src/ui/format.ts'
import { expectAccessible } from './axe.ts'
import { categoryField, chooseCategory } from './entry.ts'
import { E2E_STATE_CORRECTING } from './env.ts'

// Entries that already use an archived account or category can still be corrected (ADR 0005,
// MON-133). The invented user is in global-setup.ts.
test.use({ storageState: E2E_STATE_CORRECTING })

const { formatMoney } = formatsFor('en')

async function openEntry(page: Page, name: RegExp) {
  await page.getByRole('main').getByRole('button', { name }).click()
  const sheet = page.getByRole('dialog', { name: 'Edit transaction' })
  await expect(sheet).toBeVisible()
  const save = sheet.getByRole('button', { name: /Save changes/ })
  /** Changes the note, saves, and finds it saved. */
  const correct = async (note: string) => {
    await sheet.getByLabel('Note').fill(note)
    await save.click()
    await expect(sheet).toBeHidden()
    await page.reload()
    await page.getByRole('main').getByRole('button', { name }).click()
    await expect(sheet.getByLabel('Note')).toHaveValue(note)
  }
  return { sheet, save, correct }
}

test('an entry on an archived account keeps it and its currency', async ({
  page,
}) => {
  await page.goto('/transactions')
  const { sheet, save, correct } = await openEntry(page, /Gelato/)
  await expect(save).toContainText(formatMoney(1_200, 'EUR'))
  await expect(sheet.getByRole('radio', { name: /Stará eura/ })).toBeChecked()
  await expectAccessible(page)
  await correct('Dvě kopečky')
  await expect(save).toContainText(formatMoney(1_200, 'EUR'))
})

test('a transfer from an archived account keeps both amounts', async ({
  page,
}) => {
  await page.goto('/transactions')
  const { sheet, save, correct } = await openEntry(page, /Zbytek eur/)
  await expect(save).toContainText(formatMoney(5_000, 'EUR'))
  await expect(
    sheet
      .getByRole('radiogroup', { name: 'From account' })
      .getByRole('radio', { name: /Stará eura/ }),
  ).toBeChecked()
  await correct('Po dovolené')
  await expect(save).toContainText(formatMoney(5_000, 'EUR'))
})

for (const [what, entry, category] of [
  ['an archived category', /Hlína/, 'Keramika'],
  ['a subcategory archived with its main one', /Natural/, 'Auto · Benzín'],
] as const)
  test(`an entry in ${what} keeps it`, async ({ page }) => {
    await page.goto('/transactions')
    const { sheet, correct } = await openEntry(page, entry)
    await expect(categoryField(sheet)).toContainText(category)
    await correct('Opraveno')
    await expect(categoryField(sheet)).toContainText(category)
  })

test('what is archived is not offered to other entries', async ({ page }) => {
  await page.goto('/transactions')
  const { sheet } = await openEntry(page, /Hlína/)
  await expect(sheet.getByRole('radio', { name: 'Běžný účet' })).toBeChecked()
  await expect(sheet.getByRole('radio', { name: /Stará eura/ })).toHaveCount(0)
  await page.reload()

  await page
    .getByRole('navigation')
    .getByRole('button', { name: 'Add transaction' })
    .click()
  const fresh = page.getByRole('dialog', { name: 'New transaction' })
  await expect(fresh.getByRole('radio', { name: 'Běžný účet' })).toBeVisible()
  await expect(fresh.getByRole('radio', { name: /Stará eura/ })).toHaveCount(0)
  await chooseCategory(fresh, 'Jídlo')
  await categoryField(fresh).getByRole('button').first().click()
  await expect(fresh.getByRole('button', { name: 'Keramika' })).toHaveCount(0)
})

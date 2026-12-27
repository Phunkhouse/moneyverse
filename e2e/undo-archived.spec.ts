import { expect, test } from '@playwright/test'
import { chooseCategory } from './entry.ts'
import { E2E_STATE_DESCRIPTIONS } from './env.ts'

// "Day care" is in an archived category (global-setup.ts). Undo puts it back as it was (MON-132).
test.use({ storageState: E2E_STATE_DESCRIPTIONS })

test('Undo brings back an entry of an archived category (R-3)', async ({
  page,
}) => {
  const entry = page.getByRole('main').getByRole('button', { name: /Day care/ })
  const sheet = page.getByRole('dialog', { name: 'Edit transaction' })
  const undo = page.getByRole('button', { name: 'Undo', exact: true })
  await page.goto('/transactions')
  await expect(entry).toHaveAccessibleName(/Nursery/)

  // Moved to another category.
  await entry.click()
  await chooseCategory(sheet, 'Gifts')
  await sheet.getByRole('button', { name: /Save changes/ }).click()
  await expect(entry).toHaveAccessibleName(/Gifts/)
  await undo.click()
  await expect(entry).toHaveAccessibleName(/Nursery/)

  // Deleted.
  await entry.click()
  await sheet.getByRole('button', { name: 'Delete transaction' }).click()
  await expect(entry).toHaveCount(0)
  await undo.click()
  await expect(entry).toHaveAccessibleName(/Nursery/)
})

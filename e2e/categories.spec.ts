import { expect, test } from '@playwright/test'
import { E2E_STATE_CURRENCY } from './env.ts'

// A category's icon (R-26): chosen with the name, and changed later.
// Not the main user: the export test counts that one's categories.
test.use({ storageState: E2E_STATE_CURRENCY })

test('a category gets an icon, and the icon can be changed', async ({
  page,
}) => {
  await page.goto('/categories')
  await page.getByRole('button', { name: 'Add category' }).click()
  const add = page.getByRole('dialog', { name: 'New category' })
  // Until one is chosen, the icon follows the kind.
  await expect(add.getByRole('radio', { name: 'Tag' })).toBeChecked()
  await add.getByRole('radio', { name: 'Income' }).check()
  await expect(add.getByRole('radio', { name: 'Banknote' })).toBeChecked()
  await add.getByRole('radio', { name: 'Spending' }).check()
  await add.getByRole('radio', { name: 'Ticket' }).check()

  // A problem with the name keeps the icon.
  await add.getByRole('button', { name: 'Save' }).click()
  await expect(add.getByLabel('Name')).toHaveAttribute('aria-invalid', 'true')
  await expect(add.getByRole('radio', { name: 'Ticket' })).toBeChecked()

  await add.getByLabel('Name').fill('Divadlo')
  await add.getByRole('button', { name: 'Save' }).click()
  await expect(add).toBeHidden()

  const row = page.getByRole('button', { name: 'Divadlo' })
  const edit = page.getByRole('dialog', { name: 'Edit category' })
  await row.click()
  await expect(edit.getByRole('radio', { name: 'Ticket' })).toBeChecked()
  await edit.getByRole('radio', { name: 'Heart' }).check()
  await edit.getByRole('button', { name: 'Save' }).click()
  await expect(edit).toBeHidden()

  await page.reload()
  await row.click()
  await expect(edit.getByRole('radio', { name: 'Heart' })).toBeChecked()
})

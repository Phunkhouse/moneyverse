import { expect, test } from '@playwright/test'
import { E2E_STATE_CURRENCY } from './env.ts'

// A category's icon (R-26): chosen with the name, and changed later.
// Not the main user: the export test counts that one's categories.
test.use({ storageState: E2E_STATE_CURRENCY })

test('a category gets an icon, and the icon can be changed', async ({
  page,
}) => {
  await page.goto('/kategorie')
  await page.getByRole('button', { name: 'Přidat kategorii' }).click()
  const add = page.getByRole('dialog', { name: 'Nová kategorie' })
  // Until one is chosen, the icon follows the kind.
  await expect(add.getByRole('radio', { name: 'Štítek' })).toBeChecked()
  await add.getByRole('radio', { name: 'Příjmy' }).check()
  await expect(add.getByRole('radio', { name: 'Bankovka' })).toBeChecked()
  await add.getByRole('radio', { name: 'Výdaje' }).check()
  await add.getByRole('radio', { name: 'Vstupenka' }).check()

  // A problem with the name keeps the icon.
  await add.getByRole('button', { name: 'Uložit' }).click()
  await expect(add.getByLabel('Název')).toHaveAttribute('aria-invalid', 'true')
  await expect(add.getByRole('radio', { name: 'Vstupenka' })).toBeChecked()

  await add.getByLabel('Název').fill('Divadlo')
  await add.getByRole('button', { name: 'Uložit' }).click()
  await expect(add).toBeHidden()

  const row = page.getByRole('button', { name: 'Divadlo' })
  const edit = page.getByRole('dialog', { name: 'Upravit kategorii' })
  await row.click()
  await expect(edit.getByRole('radio', { name: 'Vstupenka' })).toBeChecked()
  await edit.getByRole('radio', { name: 'Srdce' }).check()
  await edit.getByRole('button', { name: 'Uložit' }).click()
  await expect(edit).toBeHidden()

  await page.reload()
  await row.click()
  await expect(edit.getByRole('radio', { name: 'Srdce' })).toBeChecked()
})

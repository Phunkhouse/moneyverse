import { expect, test } from '@playwright/test'

// The new account's type is a select (Subfloor's): the opening field follows the chosen type.
// Nothing is saved, so the other tests' ledger stays as it is.
test('choosing a type changes the opening field', async ({ page }) => {
  await page.goto('/ucty')
  await page.getByRole('button', { name: 'Přidat účet' }).click()
  const sheet = page.getByRole('dialog', { name: 'Nový účet' })
  await expect(sheet.getByLabel('Počáteční zůstatek')).toBeVisible()

  await sheet.getByLabel('Typ').selectOption({ label: 'Kreditní karta' })
  await expect(sheet.getByLabel('Počáteční dluh')).toBeVisible()
  await expect(
    sheet.getByText('Kolik na kartě dlužíte ke dni níže, jako kladné číslo.'),
  ).toBeVisible()

  await sheet.getByLabel('Typ').selectOption({ label: 'Běžný účet' })
  await expect(sheet.getByLabel('Počáteční zůstatek')).toBeVisible()
})

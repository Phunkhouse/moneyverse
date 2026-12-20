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

// The day the account starts is Subfloor's DateField: its calendar is in Czech and a chosen day
// lands in the field. Nothing is saved.
test('a day chosen in the calendar fills the date field', async ({ page }) => {
  await page.goto('/ucty')
  await page.getByRole('button', { name: 'Přidat účet' }).click()
  const sheet = page.getByRole('dialog', { name: 'Nový účet' })
  await sheet.getByRole('button', { name: 'Vybrat datum' }).click()

  const calendar = page.getByRole('dialog', { name: 'Ke dni' })
  await expect(
    calendar.getByRole('button', { name: 'Předchozí měsíc' }),
  ).toBeVisible()
  // The first day of the month shown, never today (the default): the 1st, or the 2nd on the 1st.
  const day = calendar
    .getByRole('gridcell', { selected: false })
    .filter({ hasText: /^[12]$/ })
    .first()
  const number = (await day.textContent())?.trim()
  await day.click()

  await expect(calendar).toBeHidden()
  await expect(sheet.getByRole('textbox', { name: 'Ke dni' })).toHaveValue(
    new RegExp(`^${number}\\.`),
  )
})

import { expect, test } from '@playwright/test'

// The new account's type is a select (Subfloor's): the opening field follows the chosen type.
// Nothing is saved, so the other tests' ledger stays as it is.
test('choosing a type changes the opening field', async ({ page }) => {
  await page.goto('/accounts')
  await page.getByRole('button', { name: 'Add account' }).click()
  const sheet = page.getByRole('dialog', { name: 'New account' })
  await expect(sheet.getByLabel('Opening balance')).toBeVisible()

  await sheet.getByLabel('Type').selectOption({ label: 'Credit card' })
  await expect(sheet.getByLabel('Opening debt')).toBeVisible()
  await expect(
    sheet.getByText(
      'What you owe on the card on that day, as a positive number.',
    ),
  ).toBeVisible()

  // Money lent out is a value, not a debt, and the form says so (MON-71).
  await sheet.getByLabel('Type').selectOption({ label: 'Private debt' })
  await expect(sheet.getByLabel('Opening value')).toBeVisible()
  await expect(sheet.getByText(/^Money you’ve lent out/)).toBeVisible()
  await expect(sheet.getByRole('radio', { name: 'Contract' })).toBeChecked()

  await sheet.getByLabel('Type').selectOption({ label: 'Current' })
  await expect(sheet.getByLabel('Opening balance')).toBeVisible()
})

// The day the account starts is Subfloor's DateField: its calendar is in Czech and a chosen day
// lands in the field. Nothing is saved.
test('a day chosen in the calendar fills the date field', async ({ page }) => {
  await page.goto('/accounts')
  await page.getByRole('button', { name: 'Add account' }).click()
  const sheet = page.getByRole('dialog', { name: 'New account' })
  await sheet.getByRole('button', { name: 'Pick a date' }).click()

  const calendar = page.getByRole('dialog', { name: 'As of' })
  await expect(
    calendar.getByRole('button', { name: 'Previous month' }),
  ).toBeVisible()
  // The first day of the month shown, never today (the default): the 1st, or the 2nd on the 1st.
  const day = calendar
    .getByRole('gridcell', { selected: false })
    .filter({ hasText: /^[12]$/ })
    .first()
  const number = (await day.textContent())?.trim()
  await day.click()

  await expect(calendar).toBeHidden()
  await expect(sheet.getByRole('textbox', { name: 'As of' })).toHaveValue(
    new RegExp(`^0?${number}/`),
  )
})

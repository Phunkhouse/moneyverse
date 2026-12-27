import { expect, test } from '@playwright/test'
import { chooseCategory } from './entry.ts'

// A mistyped year, such as 1026 for 2026, is refused with a reason where it was typed (MON-134). Nothing
// is saved, so the invented user's data stays as it was.
const REASON = 'Enter a valid date from 1970 to 2099.'

test('an account cannot start in an impossible year', async ({ page }) => {
  await page.goto('/accounts')
  await page.getByRole('button', { name: 'Add account' }).click()
  const sheet = page.getByRole('dialog', { name: 'New account' })
  await sheet.getByLabel('Name').fill('Typo')
  const day = sheet.getByRole('textbox', { name: 'As of' })
  await day.fill('01/01/1026')
  await day.blur()
  await sheet.getByRole('button', { name: 'Save' }).click()
  await expect(sheet.getByText(REASON)).toBeVisible()
  await expect(day).toHaveAttribute('aria-invalid', 'true')
  await expect(sheet).toBeVisible()
})

test('quick add does not save an entry in an impossible year', async ({
  page,
}) => {
  await page.goto('/')
  await page
    .getByRole('navigation')
    .getByRole('button', { name: 'Add transaction' })
    .click()
  const sheet = page.getByRole('dialog', { name: 'New transaction' })
  await sheet.getByRole('button', { name: '5', exact: true }).click()
  await chooseCategory(sheet, 'Jídlo')
  const save = sheet.getByRole('button', { name: /Save expense/ })
  await expect(save).toBeEnabled()
  const day = sheet.getByRole('textbox', { name: 'Pick a date' })
  await day.fill('01/01/1026')
  await day.blur()
  await expect(sheet.getByText(REASON)).toBeVisible()
  await expect(save).toBeDisabled()
  await sheet.getByRole('radio', { name: 'Today' }).check()
  await expect(sheet.getByText(REASON)).toHaveCount(0)
  await expect(save).toBeEnabled()
})

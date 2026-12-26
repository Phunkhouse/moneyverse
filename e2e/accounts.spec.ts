import { expect, test, type Locator } from '@playwright/test'
import { E2E_STATE_PICTURES } from './env.ts'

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

// MON-127: the browser's own date field, hidden under the drawn one, must not make it taller.
for (const width of [390, 1280])
  test(`the fields of the form are equally high at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/accounts')
    await page.getByRole('button', { name: 'Add account' }).click()
    const sheet = page.getByRole('dialog', { name: 'New account' })
    const name = sheet.getByLabel('Name')
    const opening = sheet.getByLabel('Opening balance')
    const day = sheet.getByRole('textbox', { name: 'As of' })
    // Rounded: at the end of a dialog's opening, 44 px can still be 43.99999.
    const height = async (part: Locator) =>
      Math.round(((await part.boundingBox())?.height ?? 0) * 100) / 100
    const heights = async () => ({
      name: await height(name),
      type: await height(sheet.getByLabel('Type')),
      opening: await height(opening),
      day: await height(day),
    })
    const even = { name: 44, type: 44, opening: 44, day: 44 }

    // The day starts as today, the amount empty; then the other way round.
    await expect(day).not.toHaveValue('')
    expect(await heights()).toEqual(even)
    await name.fill('Rezerva')
    await opening.fill('1234.5')
    await day.fill('')
    await name.focus()
    expect(await heights()).toEqual(even)
  })

// MON-105: the forms' accounts are in the app's shell, which stays when the page changes.
test.describe('right after an account is created', () => {
  // This one saves, so not with the user whose ledger the other tests count.
  test.use({ storageState: E2E_STATE_PICTURES })

  test('it is offered for a transaction and a recurring payment', async ({
    page,
  }) => {
    const name = `Čerstvý ${crypto.randomUUID().slice(0, 8)}`
    await page.goto('/accounts')
    await page.getByRole('button', { name: 'Add account' }).click()
    const sheet = page.getByRole('dialog', { name: 'New account' })
    await sheet.getByLabel('Name').fill(name)
    await sheet.getByRole('button', { name: 'Save' }).click()
    await expect(page).toHaveURL(/\/accounts\/.+/)

    // Never a page load from here on: it would hide the bug.
    const nav = page.getByRole('navigation')
    await nav.getByRole('button', { name: 'Add transaction' }).click()
    const entry = page.getByRole('dialog', { name: 'New transaction' })
    await entry.getByRole('radio', { name, exact: true }).check()
    await entry.getByRole('button', { name: 'Close' }).click()
    await expect(entry).toBeHidden()

    await nav.getByRole('link', { name: 'Plan' }).click()
    await page
      .getByRole('main')
      .getByRole('radio', { name: 'Calendar' })
      .check()
    await page.getByRole('button', { name: 'Add payment' }).first().click()
    await expect(
      page.getByRole('dialog').getByRole('option', { name }),
    ).toHaveCount(1)
  })
})

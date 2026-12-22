import { expect, test } from '@playwright/test'
import { E2E_STATE_CURRENCY } from './env.ts'

// Amounts typed in the kit's AmountField (Subfloor's NumberField, ADR 0007), with an invented user
// who has a CZK and a EUR account (global-setup.ts). The field writes Czech form; the server
// parses what it sends into minor units.
test.use({ storageState: E2E_STATE_CURRENCY })

test('an opening balance is checked as typed and saved as shown', async ({
  page,
}) => {
  await page.goto('/ucty')
  await page.getByRole('button', { name: 'Přidat účet' }).click()
  const sheet = page.getByRole('dialog', { name: 'Nový účet' })
  await sheet.getByLabel('Název').fill('Spoření')
  const opening = sheet.getByLabel('Počáteční zůstatek')

  // Text that is not a number: the field is marked at once, and saving stops there with the
  // reason, keeping the text.
  await opening.fill('12,5,0')
  await opening.blur()
  await expect(opening).toHaveAttribute('aria-invalid', 'true')
  await sheet.getByRole('button', { name: 'Uložit' }).click()
  await expect(opening).toBeFocused()
  await expect(opening).toHaveValue('12,5,0')
  expect(
    await opening.evaluate((el: HTMLInputElement) => el.validationMessage),
  ).toBe('Zadejte částku jako 1\u00a0234,50.')

  // Saved with Enter while still typing: the field is left first and rounds to two decimals.
  await opening.fill('25000,505')
  await opening.press('Enter')
  await expect(sheet).toBeHidden()
  // Saving opens the new account's page.
  await expect(page.getByRole('heading', { name: 'Spoření' })).toBeVisible()
  await expect(page.getByRole('main')).toContainText(/25\s000,51\sKč/)
})

test('a transfer into another currency saves the amount that arrived', async ({
  page,
}) => {
  await page.goto('/')
  await page
    .getByRole('navigation')
    .getByRole('button', { name: 'Přidat transakci' })
    .click()
  const sheet = page.getByRole('dialog', { name: 'Nová transakce' })
  await sheet.getByRole('radio', { name: 'Převod' }).check()
  for (const digit of ['1', '0', '0'])
    await sheet.getByRole('button', { name: digit, exact: true }).click()
  await sheet
    .getByRole('radiogroup', { name: 'Na účet' })
    .getByRole('radio', { name: /Cesty/ })
    .check()

  const save = sheet.getByRole('button', { name: /Uložit převod/ })
  await expect(save).toBeDisabled()
  const arrived = sheet.getByLabel('Na cílový účet dorazilo (EUR)')
  // A number first, then text that is not one: saving waits instead of keeping the number.
  await arrived.fill('4,0')
  await expect(save).toBeEnabled()
  await arrived.pressSequentially(',5')
  await expect(save).toBeDisabled()
  // The text being typed stays as it is.
  await expect(arrived).toHaveValue('4,0,5')
  await arrived.fill('4,05')
  await expect(save).toBeEnabled()
  await save.click()

  await expect(page.getByRole('status')).toContainText('Uloženo 100 Kč')
  await page.goto('/ucty')
  const travel = page.getByRole('link', { name: /Cesty/ })
  await expect(travel).toContainText(/4,05\s€/)
  // The tests' database has no ČNB rates, so euros really cannot be converted (MON-55).
  // Only what is visible: while a page streams in, React may briefly hold a second, hidden copy of
  // its content, which text locators also find (role locators do not).
  await expect(
    page.getByText(/zatím chybí kurz ČNB/).filter({ visible: true }),
  ).toBeVisible()

  // Only an account's own page gives the transfer a direction (MON-56).
  const row = page
    .getByRole('main')
    .getByRole('row')
    .filter({ hasText: /→ Cesty/ })
  await travel.click()
  await expect(row).toContainText(/\+4,05\s€/)
  await page.goto('/transakce')
  await expect(row).toContainText(/100\sKč/)
  await expect(row).not.toContainText(/[+\-−]\s?100\sKč/)
})

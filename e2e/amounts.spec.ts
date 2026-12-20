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

  // Text that is not a number: the field is marked at once, and the server says why on saving.
  await opening.fill('12,5,0')
  await opening.blur()
  await expect(opening).toHaveAttribute('aria-invalid', 'true')
  await sheet.getByRole('button', { name: 'Uložit' }).click()
  await expect(sheet.getByText('Zadejte částku jako 1 234,50.')).toBeVisible()

  // Left, the field writes the number in Czech form, rounded to two decimals.
  await opening.fill('25000,505')
  await opening.blur()
  await expect(opening).toHaveValue(/^25\s000,51$/)
  await sheet.getByRole('button', { name: 'Uložit' }).click()
  await expect(sheet).toBeHidden()
  // Saving opens the new account's page.
  await expect(page.getByRole('heading', { name: 'Spoření' })).toBeVisible()
  await expect(page.getByRole('main')).toContainText(/25\s000,51\sKč/)
})

test('a transfer into another currency saves the amount that arrived', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Přidat transakci' }).click()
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
  await arrived.fill('4,0,5')
  await expect(save).toBeDisabled()
  await arrived.fill('4,05')
  await expect(save).toBeEnabled()
  await save.click()

  await expect(page.getByRole('status')).toContainText('Uloženo 100 Kč')
  await page.goto('/ucty')
  await expect(page.getByRole('link', { name: /Cesty/ })).toContainText(
    /4,05\s€/,
  )
})

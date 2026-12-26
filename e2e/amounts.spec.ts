import { expect, test } from '@playwright/test'
import { E2E_STATE_CURRENCY } from './env.ts'

// Amounts typed in the kit's AmountField (Subfloor's NumberField, ADR 0007), with an invented user
// who has a CZK and a EUR account (global-setup.ts). The field writes English form (Czech is in languages.spec.ts); the server
// parses what it sends into minor units.
test.use({ storageState: E2E_STATE_CURRENCY })

test('an opening balance is checked as typed and saved as shown', async ({
  page,
}) => {
  await page.goto('/accounts')
  await page.getByRole('button', { name: 'Add account' }).click()
  const sheet = page.getByRole('dialog', { name: 'New account' })
  await sheet.getByLabel('Name').fill('Savings')
  const opening = sheet.getByLabel('Opening balance')

  // Text that is not a number: the field is marked at once, and saving stops there with the
  // reason, keeping the text.
  await opening.fill('12.5.0')
  await opening.blur()
  await expect(opening).toHaveAttribute('aria-invalid', 'true')
  await sheet.getByRole('button', { name: 'Save' }).click()
  await expect(opening).toBeFocused()
  await expect(opening).toHaveValue('12.5.0')
  expect(
    await opening.evaluate((el: HTMLInputElement) => el.validationMessage),
  ).toBe('Enter an amount such as 1\u00a0234.50.')

  // Saved with Enter while still typing: the field is left first and rounds to two decimals.
  await opening.fill('25000.505')
  await opening.press('Enter')
  await expect(sheet).toBeHidden()
  // Saving opens the new account's page.
  await expect(page.getByRole('heading', { name: 'Savings' })).toBeVisible()
  await expect(page.getByRole('main')).toContainText(/25\s000\.51\sKč/)
})

test('a transfer into another currency saves the amount that arrived', async ({
  page,
}) => {
  await page.goto('/')
  await page
    .getByRole('navigation')
    .getByRole('button', { name: 'Add transaction' })
    .click()
  const sheet = page.getByRole('dialog', { name: 'New transaction' })
  await sheet.getByRole('radio', { name: 'Transfer' }).check()
  for (const digit of ['1', '0', '0'])
    await sheet.getByRole('button', { name: digit, exact: true }).click()
  await sheet
    .getByRole('radiogroup', { name: 'To account' })
    .getByRole('radio', { name: /Cesty/ })
    .check()

  const save = sheet.getByRole('button', { name: /Save transfer/ })
  await expect(save).toBeDisabled()
  const arrived = sheet.getByLabel('Amount received (EUR)')
  // A number first, then text that is not one: saving waits instead of keeping the number.
  await arrived.fill('4.0')
  await expect(save).toBeEnabled()
  await arrived.pressSequentially('.5')
  await expect(save).toBeDisabled()
  // The text being typed stays as it is.
  await expect(arrived).toHaveValue('4.0.5')
  await arrived.fill('4.05')
  await expect(save).toBeEnabled()
  await save.click()

  await expect(page.getByRole('status')).toContainText('Saved 100 Kč')
  await page.goto('/accounts')
  const travel = page.getByRole('link', { name: /Cesty/ })
  await expect(travel).toContainText(/€4\.05/)
  // The tests' database has no ČNB rates, so euros really cannot be converted (MON-55).
  // Only what is visible: while a page streams in, React may briefly hold a second, hidden copy of
  // its content, which text locators also find (role locators do not).
  await expect(
    page.getByText(/its ČNB rate is missing/).filter({ visible: true }),
  ).toBeVisible()

  // Only an account's own page gives the transfer a direction (MON-56).
  const row = page
    .getByRole('main')
    .getByRole('row')
    .filter({ hasText: /→ Cesty/ })
  await travel.click()
  await expect(row).toContainText(/\+€4\.05/)
  await page.goto('/transactions')
  await expect(row).toContainText(/100\sKč/)
  await expect(row).not.toContainText(/[+\-−]\s?100\sKč/)
})

test('Safari does not take a number field for a verification code', async ({
  page,
}) => {
  // Safari's own rule (iOS 27): a pattern that accepts "1234" but no letter means a code, whatever
  // `autocomplete` says, and the keyboard then offers a saved one (MON-109).
  const codeLike = () =>
    page.locator('input[pattern]').evaluateAll((inputs) =>
      inputs
        .map((input) => input as HTMLInputElement)
        .filter(({ pattern }) => {
          const whole = new RegExp(`^(?:${pattern})$`, 'v')
          return whole.test('1234') && !whole.test('a')
        })
        .map((input) => input.labels?.[0]?.textContent),
    )

  await page.goto('/plan?view=calendar')
  await page
    .getByRole('button', { name: 'Add payment' })
    .filter({ visible: true })
    .click()
  const sheet = page.getByRole('dialog', { name: 'New recurring payment' })
  const amount = sheet.getByLabel('Amount (CZK)')
  await expect(amount).toHaveAttribute('inputmode', 'decimal')
  await sheet.getByLabel('Repeats').selectOption('Custom…')
  await expect(sheet.getByLabel('Repeat every')).toBeVisible()
  expect(await codeLike()).toEqual([])

  // The field still checks what is typed.
  await amount.fill('12.5.0')
  await amount.blur()
  await expect(amount).toHaveAttribute('aria-invalid', 'true')
})

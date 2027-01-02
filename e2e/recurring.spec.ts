import { expectAccessible } from './axe.ts'
import { expect, test } from '@playwright/test'
import { formatsFor, timeInPrague, todayInPrague } from '../src/ui/format.ts'
import { E2E_STATE_RECURRING } from './env.ts'

const { formatMoney } = formatsFor('en')

test.use({ storageState: E2E_STATE_RECURRING })

const czk = (minor: number) => formatMoney(minor, 'CZK')

test('a recurring payment waits for a tap, and a month can be skipped (R-15, R-16, R-30, AC-11)', async ({
  page,
}) => {
  const main = page.getByRole('main')
  const form = page.getByRole('dialog', { name: 'New recurring payment' })
  const confirm = main.getByRole('button', { name: /^Confirm Telefon/ })
  const undo = page.getByRole('button', { name: 'Undo', exact: true })
  const state = (text: string) => main.getByText(text, { exact: true })

  await page.goto('/plan')
  await main.getByRole('radio', { name: 'Calendar' }).check()
  await expect(page).toHaveURL('/plan?view=calendar')
  await main.getByRole('button', { name: 'Add payment' }).click()
  await form.getByRole('button', { name: 'Save payment' }).click()
  await expect(form.getByText('Enter a name')).toBeVisible()
  await form.getByLabel('Name').fill('Telefon')
  await form.getByLabel('Amount').fill('499')
  await form.getByLabel('Category').selectOption({ label: 'Služby' })
  await expectAccessible(page)
  await form.getByRole('button', { name: 'Save payment' }).click()
  await expect(form).toBeHidden()

  // Due today, and nothing is recorded yet.
  await expect(confirm).toBeVisible()
  await expectAccessible(page)
  await page.goto('/transactions')
  await expect(main.getByText('Telefon')).toHaveCount(0)

  // Confirmed with one tap on Přehled, and taken back.
  await page.goto('/')
  await confirm.click()
  await expect(
    page.getByText(`Saved ${czk(499_00)} · Telefon`).first(),
  ).toBeVisible()
  await expect(confirm).toHaveCount(0)
  await undo.click()
  await expect(confirm).toBeVisible()

  // Another amount, this month only; the payment keeps its own.
  await main.getByRole('link', { name: /^Coming up/ }).click()
  await main.getByRole('button', { name: /^Different amount Telefon/ }).click()
  const other = page.getByRole('dialog', { name: 'Confirm payment' })
  await other.getByLabel('Amount').fill('612.50')
  await other.getByRole('button', { name: 'Confirm' }).click()
  await expect(other).toBeHidden()
  await expect(state('Confirmed')).toBeVisible()
  await expect(confirm).toHaveCount(0)
  await expect(main.getByRole('button', { name: /^Telefon/ })).toContainText(
    czk(-499_00),
  )
  await page.goto('/transactions')
  await expect(main.getByText(czk(-612_50)).first()).toBeVisible()

  // Next month is skipped ahead, and the skip is taken back.
  await page.goto('/plan?view=calendar')
  await main.getByRole('button', { name: 'Next month' }).click()
  await main.getByRole('button', { name: /1 payment/ }).click()
  await main.getByRole('button', { name: /^Skip this month Telefon/ }).click()
  await expect(state('Skipped')).toBeVisible()
  await expectAccessible(page)
  await main.getByRole('button', { name: /^Undo skip Telefon/ }).click()
  await expect(state('Skipped')).toHaveCount(0)

  // Ended, it is no longer due; Undo brings it back.
  const row = main.getByRole('button', { name: /^Telefon/ })
  await row.click()
  await page.getByRole('button', { name: 'End payment' }).click()
  await expect(row).toHaveCount(0)
  await undo.click()
  await expect(row).toBeVisible()
})

test('a monthly transfer shows on the account it goes to', async ({ page }) => {
  const main = page.getByRole('main')
  await page.goto('/plan?view=calendar')
  await main.getByRole('button', { name: 'Add payment' }).click()
  const form = page.getByRole('dialog')
  await form.getByRole('radio', { name: 'Transfer' }).check()
  await form.getByLabel('Name').fill('Na spoření')
  await form.getByLabel('Amount').fill('7500')
  await form.getByLabel('To account').selectOption({ label: 'Spoření (CZK)' })
  await form.getByRole('button', { name: 'Save payment' }).click()
  await expect(form).toBeHidden()
  await page.goto('/accounts')
  await expect(
    main.getByText(
      `${formatMoney(7_500_00, 'CZK', { signed: true })} every month`,
    ),
  ).toBeVisible()
})

test('a payment repeats every few months or years (R-15, MON-96)', async ({
  page,
}) => {
  const main = page.getByRole('main')
  const form = page.getByRole('dialog')
  const repeats = form.getByLabel('Repeats')
  const every = form.getByLabel('Repeat every')
  const unit = form.getByLabel('Unit')
  const row = main.getByRole('button', { name: /^Antivir/ })
  const save = async () => {
    await form.getByRole('button', { name: 'Save payment' }).click()
    await expect(form).toBeHidden()
  }

  await page.goto('/plan?view=calendar')
  await main.getByRole('button', { name: 'Add payment' }).click()
  await form.getByLabel('Name').fill('Antivir')
  await form.getByLabel('Amount').fill('1190')
  await form.getByLabel('Category').selectOption({ label: 'Služby' })
  await expect(every).toHaveCount(0)
  await repeats.selectOption('Custom…')
  await expect(every).toHaveValue('2')
  await every.fill('121')
  await form.getByRole('button', { name: 'Save payment' }).click()
  await expect(form.getByText('Enter 1 to 120 months')).toBeVisible()
  await expectAccessible(page)
  await every.fill('2')
  await unit.selectOption('years')
  await save()

  // Confirmed, the next one is two years ahead, so the row shows its year beside the leaf.
  const year = new Date().getFullYear()
  await main.getByRole('button', { name: /^Confirm Antivir/ }).click()
  await expect(row.getByText(`· ${year + 2}`, { exact: true })).toBeVisible()

  // It opens as it was set; twelve months are a year, one of the named choices.
  await row.click()
  await expect(repeats).toHaveValue('custom')
  await expect(every).toHaveValue('2')
  await expect(unit).toHaveValue('years')
  await unit.selectOption('months')
  await every.fill('12')
  await save()
  await row.click()
  await expect(repeats).toHaveValue('12')
  await expect(every).toHaveCount(0)
})

test('a payment confirms itself once its time has come (R-16, ADR 0010)', async ({
  page,
}) => {
  const main = page.getByRole('main')
  const form = page.getByRole('dialog')
  const automatic = form.getByRole('switch', { name: 'Confirm automatically' })
  const time = form.getByRole('textbox', { name: 'Time on the due day' })
  const row = main.getByRole('button', { name: /^Filmy/ })
  const save = form.getByRole('button', { name: 'Save payment' })

  await page.goto('/plan?view=calendar')
  await main.getByRole('button', { name: 'Add payment' }).click()
  await form.getByLabel('Name').fill('Filmy')
  await form.getByLabel('Amount').fill('299')
  await form.getByLabel('Category').selectOption({ label: 'Služby' })
  await expect(time).toHaveCount(0)
  await automatic.click()
  await expect(time).toHaveValue('12:00')
  await expectAccessible(page)
  await time.fill('')
  await save.click()
  await expect(form.getByText(/^Enter a time such as/).first()).toBeVisible()

  // Midnight has always passed, so it is recorded without a tap.
  await time.fill('00:00')
  await save.click()
  await expect(form).toBeHidden()
  await expect(row).toContainText('Automatic at 00:00')
  await expect(
    main.getByRole('button', { name: /^Confirm Filmy/ }),
  ).toHaveCount(0)
  await expectAccessible(page)
  await page.goto('/transactions')
  await expect(main.getByText('Filmy')).toHaveCount(1)

  // Deleted, the month waits for a tap and is not recorded again.
  await main.getByRole('button', { name: /Filmy/ }).click()
  await form.getByRole('button', { name: 'Delete transaction' }).click()
  await expect(form).toBeHidden()
  await page.goto('/')
  await expect(
    main.getByRole('button', { name: /^Confirm Filmy/ }),
  ).toBeVisible()
  await page.goto('/transactions')
  await expect(main.getByText('Filmy')).toHaveCount(0)

  // Noon goes without saying.
  await page.goto('/plan?view=calendar')
  await row.click()
  await expect(automatic).toBeChecked()
  await expect(time).toHaveValue('0:00')
  await time.fill('12:00')
  await save.click()
  await expect(form).toBeHidden()
  await expect(row).toContainText('Automatic')
  await expect(row).not.toContainText('Automatic at')
})

// The browser's clock moves here, the server's cannot, as in after-midnight.spec.ts.
test('an open app loads anew once an automatic payment’s time has passed', async ({
  page,
}) => {
  const main = page.getByRole('main')
  const form = page.getByRole('dialog')
  await page.goto('/plan?view=calendar')
  await main.getByRole('button', { name: 'Add payment' }).click()
  await form.getByLabel('Name').fill('Hudba')
  await form.getByLabel('Amount').fill('169')
  await form.getByLabel('Category').selectOption({ label: 'Služby' })
  await form.getByRole('switch', { name: 'Confirm automatically' }).click()
  await form.getByRole('textbox', { name: 'Time on the due day' }).fill('23:59')
  await form.getByRole('button', { name: 'Save payment' }).click()
  await expect(form).toBeHidden()

  // On its day it is announced, without a button to confirm it.
  await page.goto('/')
  await expect(main.getByText('Automatic at 23:59')).toBeVisible()
  await expect(
    main.getByRole('button', { name: /^Confirm Hudba/ }),
  ).toHaveCount(0)
  await expect(
    page
      .getByRole('navigation')
      .getByRole('button', { name: 'Add transaction' }),
  ).not.toHaveAttribute('aria-disabled', 'true')

  let loads = 0
  page.on('request', (request) => {
    if (request.headers()['next-action']) loads++
  })
  const look = () =>
    page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await look()
  await page.waitForTimeout(300)
  expect(loads).toBe(0)
  const late = [21, 22]
    .map((hour) => new Date(`${todayInPrague()}T${hour}:59:30Z`))
    .find((time) => timeInPrague(time) === '23:59')!
  await page.clock.setFixedTime(late)
  await look()
  await expect.poll(() => loads).toBe(1)
})

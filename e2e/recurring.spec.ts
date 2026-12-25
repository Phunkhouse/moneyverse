import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { formatsFor } from '../src/ui/format.ts'
import { E2E_STATE_RECURRING } from './env.ts'

const { formatMoney } = formatsFor('en')

test.use({ storageState: E2E_STATE_RECURRING })

const czk = (minor: number) => formatMoney(minor, 'CZK')

async function expectAccessible(page: Page) {
  // A message still fading in would be measured at half its contrast. Scroll-driven and
  // endless animations never end (see `a11y.spec.ts`).
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        (a) =>
          a.timeline !== document.timeline ||
          a.effect?.getTiming().iterations === Infinity ||
          a.playState !== 'running',
      ),
  )
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(violations).toEqual([])
}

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
  await main.getByRole('link', { name: 'Calendar' }).click()
  await main.getByRole('button', { name: /^Different amount Telefon/ }).click()
  const other = page.getByRole('dialog', { name: 'Confirm payment' })
  await other.getByLabel('Amount').fill('612.50')
  await other.getByRole('button', { name: 'Confirm' }).click()
  await expect(other).toBeHidden()
  await expect(state('Confirmed')).toBeVisible()
  await expect(confirm).toHaveCount(0)
  await expect(
    main.getByRole('button', { name: /^Telefon.*Monthly/ }),
  ).toContainText(czk(-499_00))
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
  const row = main.getByRole('button', { name: /^Telefon.*Monthly/ })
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
  const row = (cadence: string) =>
    main.getByRole('button', { name: new RegExp(`^Antivir.*${cadence}`) })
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

  // Confirmed, the next one is two years ahead, past the calendar's end.
  const year = new Date().getFullYear()
  await main.getByRole('button', { name: /^Confirm Antivir/ }).click()
  await expect(row('Every 2 years')).toContainText(String(year + 2))

  // It opens as it was set; twelve months are a year, one of the named choices.
  await row('Every 2 years').click()
  await expect(repeats).toHaveValue('custom')
  await expect(every).toHaveValue('2')
  await expect(unit).toHaveValue('years')
  await unit.selectOption('months')
  await every.fill('12')
  await save()
  await row('Yearly').click()
  await expect(repeats).toHaveValue('12')
  await expect(every).toHaveCount(0)
})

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
  await expect(page).toHaveURL('/plan?zobrazeni=kalendar')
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
  await page.goto('/transakce')
  await expect(main.getByText('Telefon')).toHaveCount(0)

  // Confirmed with one tap on Přehled, and taken back.
  await page.goto('/')
  await confirm.click()
  await expect(page.getByText(`Saved ${czk(499_00)} · Telefon`)).toBeVisible()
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
  await page.goto('/transakce')
  await expect(main.getByText(czk(-612_50)).first()).toBeVisible()

  // Next month is skipped ahead, and the skip is taken back.
  await page.goto('/plan?zobrazeni=kalendar')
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
  await page.goto('/plan?zobrazeni=kalendar')
  await main.getByRole('button', { name: 'Add payment' }).click()
  const form = page.getByRole('dialog')
  await form.getByRole('radio', { name: 'Transfer' }).check()
  await form.getByLabel('Name').fill('Na spoření')
  await form.getByLabel('Amount').fill('7500')
  await form.getByLabel('To account').selectOption({ label: 'Spoření (CZK)' })
  await form.getByRole('button', { name: 'Save payment' }).click()
  await expect(form).toBeHidden()
  await page.goto('/ucty')
  await expect(
    main.getByText(
      `${formatMoney(7_500_00, 'CZK', { signed: true })} every month`,
    ),
  ).toBeVisible()
})

import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { formatsFor } from '../src/ui/format.ts'
import { E2E_STATE_DISPLAY } from './env.ts'

const { formatMoney } = formatsFor('en')

test.use({ storageState: E2E_STATE_DISPLAY })

const usd = (minor: number) => formatMoney(minor, 'USD')
const whole = (minor: number) =>
  formatMoney(minor, 'USD', { decimals: 'never' })

test('totals, budgets and charts follow the chosen currency (R-23)', async ({
  page,
}) => {
  const main = page.getByRole('main')
  const choice = (name: string) => main.getByRole('radio', { name })

  await page.goto('/settings/currency')
  await expect(choice('Koruna')).toBeChecked()
  await choice('Dollar').check()
  // Shown, and once more for screen readers.
  const saved = (name: string) =>
    page.getByText(`Currency for totals: ${name}`).first()
  await expect(saved('Dollar')).toBeVisible()
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(violations).toEqual([])

  // 9 000 Kč at today's 25 Kč, against 10 000 Kč at last month's 20 Kč.
  await page.goto('/')
  await expect(main.getByText(whole(36_000)).first()).toBeVisible()
  await expect(main.getByRole('link', { name: /^Net worth/ })).toContainText(
    '▼ 28%',
  )
  // The everyday balance too.
  await expect(
    main
      .getByRole('region', { name: 'Everyday balance' })
      .getByRole('link', { name: /^Everyday balance/ }),
  ).toContainText(whole(36_000))
  // The account keeps its crowns, with the dollars below.
  const account = main
    .getByRole('listitem')
    .filter({ hasText: usd(36_000) })
    .getByRole('link', { name: /^Běžný účet/ })
  await expect(account.getByText(formatMoney(900_000, 'CZK'))).toBeVisible()
  await expect(account.getByText(usd(36_000))).toBeVisible()

  await page.goto('/accounts')
  await expect(main.getByText(whole(36_000)).first()).toBeVisible()

  await page.goto('/charts')
  await expect(main.getByText(whole(36_000)).first()).toBeVisible()
  await expect(main.getByText(/Amounts in USD are converted/)).toBeVisible()

  await page.goto('/transactions')
  await expect(main.getByText(usd(-4_000)).first()).toBeVisible()

  // Budgets are shown converted, and still set in crowns.
  await page.goto('/plan')
  await expect(main.getByText(usd(4_000)).first()).toBeVisible()
  await expect(main.getByText(`spent of ${usd(8_000)}.`)).toBeVisible()
  await page.getByRole('button', { name: /^Jídlo/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Edit budget' })
  await expect(sheet.getByLabel('Amount a month (CZK)')).toHaveValue(/^2\s000/)

  // Without any rate the totals stay in crowns and Nastavení says so; Undo returns to dollars.
  await page.goto('/settings/currency')
  await choice('Euro').check()
  await expect(
    main.getByText(/There is no ČNB exchange rate yet/),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(choice('Dollar')).toBeChecked()

  // Chosen quickly, before the first is saved: Undo goes one step back.
  await page.route('**/settings/currency', async (route) => {
    if (route.request().method() === 'POST')
      await new Promise((resolve) => setTimeout(resolve, 600))
    await route.continue()
  })
  await choice('Koruna').check()
  await choice('Euro').check()
  await expect(saved('Euro')).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(choice('Koruna')).toBeChecked()
  await page.reload()
  await expect(choice('Koruna')).toBeChecked()
})

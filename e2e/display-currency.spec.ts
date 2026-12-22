import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { formatsFor } from '../src/ui/format.ts'
import { E2E_STATE_DISPLAY } from './env.ts'

const { formatMoney } = formatsFor('cs')

test.use({ storageState: E2E_STATE_DISPLAY })

const usd = (minor: number) => formatMoney(minor, 'USD')
const whole = (minor: number) =>
  formatMoney(minor, 'USD', { decimals: 'never' })

test('totals, budgets and charts follow the chosen currency (R-23)', async ({
  page,
}) => {
  const main = page.getByRole('main')
  const choice = (name: string) => main.getByRole('radio', { name })

  await page.goto('/nastaveni')
  await expect(choice('Koruny')).toBeChecked()
  await choice('Dolary').check()
  await expect(page.getByText('Měna součtů: Dolary')).toBeVisible()
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(violations).toEqual([])

  // 9 000 Kč at today's 25 Kč, against 10 000 Kč at last month's 20 Kč.
  await page.goto('/')
  await expect(main.getByText(whole(36_000)).first()).toBeVisible()
  await expect(main.getByText(whole(14_000)).first()).toBeVisible()
  // The account keeps its crowns, with the dollars below.
  const account = main.getByRole('link', { name: /^Běžný účet/ })
  await expect(account.getByText(formatMoney(900_000, 'CZK'))).toBeVisible()
  await expect(account.getByText(usd(36_000))).toBeVisible()

  await page.goto('/ucty')
  await expect(main.getByText(whole(36_000)).first()).toBeVisible()

  await page.goto('/grafy')
  await expect(main.getByText(whole(36_000)).first()).toBeVisible()
  await expect(main.getByText(/Částky v USD jsou přepočtené/)).toBeVisible()

  await page.goto('/transakce')
  await expect(main.getByText(usd(-4_000)).first()).toBeVisible()

  // Budgets are shown converted, and still set in crowns.
  await page.goto('/plan')
  await expect(main.getByText(usd(4_000)).first()).toBeVisible()
  await expect(main.getByText(`utraceno z ${usd(8_000)}.`)).toBeVisible()
  await page.getByRole('button', { name: 'Upravit rozpočty' }).click()
  const sheet = page.getByRole('dialog', { name: 'Měsíční rozpočty' })
  await expect(sheet.getByLabel('Jídlo')).toHaveValue(/^2\s000/)
  await expect(
    sheet.getByText(`Tento měsíc ${formatMoney(100_000, 'CZK')}`),
  ).toBeVisible()

  // Without any rate the totals stay in crowns and Nastavení says so; Undo returns to dollars.
  await page.goto('/nastaveni')
  await choice('Eura').check()
  await expect(main.getByText(/Zatím chybí kurz ČNB/)).toBeVisible()
  await page.getByRole('button', { name: 'Zpět' }).click()
  await expect(choice('Dolary')).toBeChecked()
})

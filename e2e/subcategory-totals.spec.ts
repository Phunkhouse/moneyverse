import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { formatsFor } from '../src/ui/format.ts'
import { E2E_STATE_PARTS } from './env.ts'

const { formatMoney } = formatsFor('en')

// Main categories add their subcategories up (ADR 0015), on a ledger of their own from
// global-setup.ts: Jídlo 200, Restaurace 500, Potraviny 300 and Doprava 100 Kč this month.
test.use({ storageState: E2E_STATE_PARTS })

const czk = (crowns: number) => formatMoney(crowns * 100, 'CZK')

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(violations).toEqual([])
}

test('Přehled and Grafy open what a main category is made of', async ({
  page,
}) => {
  const main = page.getByRole('main')
  await page.goto('/')
  const food = main.locator('summary').filter({ hasText: 'Jídlo' })
  await expect(food).toContainText(czk(1000))
  await expect(main.getByText('Restaurace')).toBeHidden()
  await food.click()
  await expect(main.getByText('Restaurace')).toBeVisible()
  await expect(main.getByText('No subcategory')).toBeVisible()
  await expectAccessible(page)

  await page.goto('/charts')
  // 1 000 Kč against last month's 400 Kč.
  await expect(food).toContainText('+150')
  await food.click()
  const out = main.getByRole('listitem').filter({ hasText: /^Restaurace/ })
  await expect(out).toContainText(czk(500))
  await expect(out).toContainText('+25')

  const parts = main.getByRole('radiogroup', { name: 'Subcategories: Jídlo' })
  await expect(parts).toHaveCount(0)
  await main
    .getByRole('radiogroup', { name: 'Spending category' })
    .getByRole('radio', { name: 'Jídlo' })
    .click()
  await parts.getByRole('radio', { name: 'Restaurace' }).click()
  await expect(main.getByText(`1-month average: ${czk(400)}`)).toBeVisible()
  await expect(
    main
      .getByRole('group', {
        name: 'Spending per month: Jídlo · Restaurace',
      })
      .or(main.getByLabel('Spending per month: Jídlo · Restaurace'))
      .first(),
  ).toBeVisible()
  await expectAccessible(page)
})

test('searching for a main category finds its subcategories (R-6)', async ({
  page,
}) => {
  await page.goto('/transactions')
  await page.getByRole('searchbox').fill('jidlo')
  await expect(page.getByRole('main')).toContainText('4 entries')
  await expect(page.getByRole('main').getByText('Doprava')).toHaveCount(0)
})

test('a subcategory’s budget is a part of its main one’s (R-14)', async ({
  page,
}) => {
  const main = page.getByRole('main')
  const sheet = page.getByRole('dialog', { name: 'Monthly budgets' })
  const set = async (name: string, crowns: string) => {
    await sheet.getByLabel(name, { exact: true }).fill(crowns)
    await sheet.getByRole('button', { name: 'Save budgets' }).click()
    await expect(sheet).toBeHidden()
  }

  // Alone it counts by itself; the rest of Jídlo is outside.
  await page.goto('/plan')
  await main.getByRole('button', { name: 'Set budgets' }).click()
  await set('Jídlo · Restaurace', '450')
  await expect(main.getByText(`spent of ${czk(450)}`)).toBeVisible()
  await expect(
    main.getByText(`Spent ${czk(600)}. It doesn’t count towards the budget.`),
  ).toBeVisible()

  // With a budget for Jídlo it is a limit inside that one, and nothing counts twice.
  await main
    .getByRole('button', { name: /^Jídlo.*Without subcategories/ })
    .click()
  await set('Jídlo', '3000')
  await expect(main.getByText(`spent of ${czk(3000)}`)).toBeVisible()
  await expect(
    main.getByText(`Spent ${czk(100)}. It doesn’t count towards the budget.`),
  ).toBeVisible()
  await expect(main.getByRole('button', { name: /^Restaurace/ })).toContainText(
    `${czk(50)} over`,
  )
  await expect(main.getByRole('button', { name: /^Potraviny/ })).toContainText(
    'no limit',
  )
  await expectAccessible(page)

  await page.goto('/')
  await expect(main.getByText(`${czk(2000)} left`)).toBeVisible()
  await expect(main.getByText('Jídlo · Restaurace')).toBeVisible()
  await main.locator('summary').filter({ hasText: 'Jídlo' }).click()
  await expect(main.getByText('No subcategory')).toBeVisible()
  await expectAccessible(page)
})

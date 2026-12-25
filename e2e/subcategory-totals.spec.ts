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

test('a subcategory can be in another budget than its main category (ADR 0021)', async ({
  page,
}) => {
  const main = page.getByRole('main')
  const sheet = page.getByRole('dialog', { name: /budget$/ })
  const box = (name: string) =>
    sheet.getByRole('checkbox', { name, exact: true })
  const save = async () => {
    await sheet.getByRole('button', { name: 'Save budget' }).click()
    await expect(sheet).toBeHidden()
  }
  const budget = (name: string) =>
    main.getByRole('button', { name: new RegExp(`^${name}`) })

  // Alone it counts by itself; the rest of Jídlo is outside.
  await page.goto('/plan')
  await main.getByRole('button', { name: 'New budget' }).click()
  await sheet.getByLabel('Name').fill('Venku')
  await sheet.getByLabel('Amount a month').fill('450')
  await box('Restaurace').check()
  await save()
  await expect(main.getByText(`spent of ${czk(450)}`)).toBeVisible()
  await expect(
    main.getByText(`Spent ${czk(600)}. It doesn’t count towards the budget.`),
  ).toBeVisible()

  // Jídlo's own covers the other subcategories, and nothing counts twice.
  await main
    .getByRole('button', { name: /^Jídlo.*Without subcategories/ })
    .click()
  await sheet.getByLabel('Amount a month').fill('3000')
  await expect(box('Potraviny')).toBeChecked()
  await expect(box('Potraviny')).toBeDisabled()
  await expect(box('Restaurace')).not.toBeChecked()
  await expect(sheet.getByText('In Venku')).toBeVisible()
  await expectAccessible(page)
  await save()
  await expect(main.getByText(`spent of ${czk(3450)}`)).toBeVisible()
  await expect(budget('Venku')).toContainText(`${czk(50)} over`)
  await expect(budget('Jídlo')).toContainText('Jídlo without Restaurace')
  await expect(
    main.getByText(`Spent ${czk(100)}. It doesn’t count towards the budget.`),
  ).toBeVisible()

  // Doprava moves to Venku; ticking Restaurace in Jídlo's takes it from there.
  await budget('Venku').click()
  await box('Doprava').check()
  await save()
  await expect(budget('Venku')).toContainText(`${czk(150)} over`)
  await budget('Jídlo').click()
  await box('Restaurace').check()
  await expect(sheet.getByText('Moves here from Venku')).toBeVisible()
  await save()
  await expect(budget('Jídlo')).toContainText('1,000')
  await expect(budget('Venku')).not.toContainText('over')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(budget('Venku')).toContainText(`${czk(150)} over`)
  await expect(budget('Jídlo')).toContainText('Jídlo without Restaurace')
  await expectAccessible(page)

  await page.goto('/')
  await expect(
    main.getByText(`${czk(1100)} spent of ${czk(3450)}.`, { exact: true }),
  ).toBeVisible()
  await expect(
    main.getByRole('listitem').filter({ hasText: /^(Venku|Jídlo): / }),
  ).toContainText([
    `Venku: ${czk(600)}, ${czk(150)} over`,
    `Jídlo: ${czk(500)}`,
  ])
  await expectAccessible(page)
})

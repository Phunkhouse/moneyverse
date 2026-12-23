import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { formatsFor } from '../src/ui/format.ts'
import { E2E_STATE_BUDGETS } from './env.ts'

const { formatMoney } = formatsFor('en')

test.use({ storageState: E2E_STATE_BUDGETS })

const czk = (crowns: number) => formatMoney(crowns * 100, 'CZK')

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(violations).toEqual([])
}

test('budgets are set, show what is over, and can be undone (R-14, AC-10)', async ({
  page,
}) => {
  const main = page.getByRole('main')
  const sheet = page.getByRole('dialog', { name: 'Monthly budgets' })
  const save = sheet.getByRole('button', { name: 'Save budgets' })

  await page.goto('/plan')
  await expect(main.getByText('No budgets yet')).toBeVisible()
  await main.getByRole('button', { name: 'Set budgets' }).click()
  await sheet.getByLabel('Zábava').fill('-5')
  await save.click()
  await expect(sheet.getByText('A budget can’t be negative.')).toBeVisible()
  await sheet.getByLabel('Zábava').fill('300')
  await expectAccessible(page)
  await save.click()
  await expect(sheet).toBeHidden()

  // Jídlo has no budget, so its 600 Kč stay out of the total.
  const fun = main.getByRole('button', { name: /^Zábava/ })
  await expect(fun).toContainText(`${czk(46)} over`)
  await expect(main.getByText(`spent of ${czk(300)}`)).toBeVisible()
  await expect(
    main.getByText(`Spent ${czk(600)}. It doesn’t count towards the budget.`),
  ).toBeVisible()
  await page.goto('/')
  await expect(main.getByText('That’s over budget by')).toBeVisible()
  await expect(main.getByText(`Outside budgets: ${czk(600)}`)).toBeVisible()
  await expectAccessible(page)

  // A budget for Jídlo brings the total back under; Zábava alone is still over.
  await main.getByRole('link', { name: 'Budgets' }).click()
  await main.getByRole('button', { name: /^Jídlo/ }).click()
  await expect(sheet.getByLabel('Jídlo')).toBeFocused()
  await sheet.getByLabel('Jídlo').fill('5000')
  await save.click()
  await expect(sheet).toBeHidden()
  await expect(main.getByText(`spent of ${czk(5300)}`)).toBeVisible()
  await page.goto('/')
  await expect(main.getByText(`${czk(4354)} left`)).toBeVisible()
  await expect(main.getByText(`${czk(46)} over`)).toBeVisible()
  await expectAccessible(page)

  // Emptied, the budget ends; Undo returns it.
  await page.goto('/plan')
  await fun.click()
  await sheet.getByLabel('Zábava').fill('')
  await save.click()
  await expect(sheet).toBeHidden()
  await expect(main.getByText(`spent of ${czk(5000)}`)).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(main.getByText(`spent of ${czk(5300)}`)).toBeVisible()
})

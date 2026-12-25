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
  const sheet = page.getByRole('dialog', { name: /budget$/ })
  const save = sheet.getByRole('button', { name: 'Save budget' })
  const name = sheet.getByLabel('Name')
  const amount = sheet.getByLabel('Amount a month (CZK)')

  await page.goto('/plan')
  await expect(main.getByText(/^No budget yet/)).toBeVisible()
  await main.getByRole('button', { name: 'New budget' }).click()
  await expect(name).toBeFocused()
  await save.click()
  await expect(sheet.getByText('Enter a name.')).toBeVisible()
  await expect(name).toBeFocused()
  await expect(sheet.getByText('Enter an amount above zero.')).toBeVisible()
  await expect(sheet.getByText('Choose at least one category.')).toBeVisible()
  await name.fill('Večery venku')
  await amount.fill('300')
  await sheet.getByRole('searchbox', { name: 'Search categories' }).fill('zab')
  await expect(sheet.getByRole('checkbox')).toHaveCount(1)
  await sheet.getByRole('checkbox', { name: 'Zábava' }).check()
  await sheet.getByRole('radio', { name: 'Olive' }).check()
  await expectAccessible(page)
  await save.click()
  await expect(sheet).toBeHidden()

  // Jídlo has no budget, so its 600 Kč stay out of the total.
  const fun = main.getByRole('button', { name: /^Večery venku/ })
  await expect(fun).toContainText(`${czk(46)} over`)
  await expect(fun).toContainText('Zábava')
  // The sentence is for screen readers; what is seen is the chart's figure and its word.
  await expect(main.getByText(`spent of ${czk(300)}`)).toBeVisible()
  await expect(main.getByText('over', { exact: true })).toBeVisible()
  await expect(
    main.getByText(`Spent ${czk(600)}. It doesn’t count towards the budget.`),
  ).toBeVisible()
  await page.goto('/')
  // Overview draws a block per budget, and says to a screen reader what is over (MON-106).
  const spending = main.locator('section').filter({
    has: page.getByRole('heading', { name: /spending$/ }),
  })
  const blocks = spending.getByRole('listitem')
  await expect(
    spending.getByText(
      `${czk(346)} spent of ${czk(300)}. That’s over budget by ${czk(46)}.`,
    ),
  ).toBeVisible()
  await expect(blocks).toHaveCount(1)
  await expect(blocks).toContainText(
    `Večery venku: ${czk(346)}, ${czk(46)} over`,
  )
  await expectAccessible(page)

  // A budget for Jídlo, started from it, brings the total back under; the other is still over.
  await main.getByRole('link', { name: 'Budgets' }).click()
  await main.getByRole('button', { name: /^Jídlo/ }).click()
  await expect(name).toHaveValue('Jídlo')
  await expect(amount).toBeFocused()
  await expect(sheet.getByRole('checkbox', { name: 'Jídlo' })).toBeChecked()
  await amount.fill('5000')
  await save.click()
  await expect(sheet).toBeHidden()
  await expect(main.getByText(`spent of ${czk(5300)}`)).toBeVisible()
  await expect(main.getByText('left', { exact: true })).toBeVisible()
  await expectAccessible(page)
  await page.goto('/')
  await expect(
    spending.getByText(`${czk(946)} spent of ${czk(5300)}.`, { exact: true }),
  ).toBeVisible()
  // The largest first, across a phone's card beside the other; both in view.
  await expect(blocks).toContainText([
    `Jídlo: ${czk(600)}`,
    `Večery venku: ${czk(346)}, ${czk(46)} over`,
  ])
  const [food, out] = [
    await blocks.first().boundingBox(),
    await blocks.last().boundingBox(),
  ]
  expect(food!.width).toBeGreaterThan(out!.width)
  expect(out!.x).toBeGreaterThanOrEqual(food!.x + food!.width - 1)
  await expectAccessible(page)

  // Deleted, it no longer counts; Undo returns it.
  await page.goto('/plan')
  await fun.click()
  await sheet.getByRole('button', { name: 'Delete budget' }).click()
  await expect(sheet).toBeHidden()
  await expect(main.getByText(`spent of ${czk(5000)}`)).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(main.getByText(`spent of ${czk(5300)}`)).toBeVisible()
  await expect(fun).toContainText('Zábava')
})

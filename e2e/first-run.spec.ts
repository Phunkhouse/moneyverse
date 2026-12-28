import { expect, test } from '@playwright/test'
import { expectAccessible } from './axe.ts'
import { E2E_STATE_FIRST } from './env.ts'

// Přehled before there is anything to show: the first steps, ticked off as they are done.
test.use({ storageState: E2E_STATE_FIRST })

test('the first steps lead to accounts, a budget and a recurring payment, and go away', async ({
  page,
}) => {
  const steps = page.locator('section', {
    has: page.getByRole('heading', { name: 'Get set up' }),
  })
  async function addAccount(name: string, type: string) {
    await page.getByRole('button', { name: 'Add account' }).click()
    const sheet = page.getByRole('dialog', { name: 'New account' })
    await sheet.getByLabel('Name').fill(name)
    await sheet.getByLabel('Type').selectOption({ label: type })
    await sheet.getByRole('button', { name: 'Save' }).click()
    // Saving opens the new account's own page.
    await expect(page).toHaveURL(/\/accounts\/.+/)
  }

  await page.goto('/')
  await expect(
    page.getByText('Nothing here yet').filter({ visible: true }),
  ).toBeVisible()
  await expect(steps).toContainText('0 of 4 done')
  await steps.getByRole('link', { name: /Add your accounts/ }).click()
  await expect(page).toHaveURL('/accounts')
  await addAccount('První účet', 'Current')
  // The very first account can take an entry at once, without a page load (MON-105).
  await page
    .getByRole('navigation')
    .getByRole('button', { name: 'Add transaction' })
    .click()
  const entry = page.getByRole('dialog', { name: 'New transaction' })
  await expect(entry.getByRole('radio', { name: 'První účet' })).toBeVisible()
  await page.goto('/')

  await expect(steps).toContainText('1 of 4 done')
  await expect(
    page
      .getByRole('region', { name: 'Everyday balance' })
      .getByRole('link', { name: /^První účet/ }),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: /^Net worth/ })).toBeVisible()
  await expect(
    page.getByText('No transactions yet').filter({ visible: true }),
  ).toBeVisible()
  await steps.getByRole('link', { name: /Add investments/ }).click()
  await expect(page).toHaveURL('/accounts')
  await addAccount('První portfolio', 'Brokerage')
  await page.goto('/')

  await expect(steps).toContainText('2 of 4 done')
  await steps.getByRole('link', { name: /Set budgets/ }).click()
  await expect(page).toHaveURL('/plan')
  await page.getByRole('link', { name: 'Add category' }).click()
  await expect(page).toHaveURL('/categories')
  // The notes on the coloured cards, which only show without categories (MON-149).
  await expect(page.getByText('No income categories yet.')).toBeVisible()
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Add category' }).click()
  const category = page.getByRole('dialog')
  await category.getByLabel('Name').fill('Jídlo')
  await category.getByRole('button', { name: 'Save' }).click()
  await expect(category).toBeHidden()
  await page.goto('/plan')
  await page.getByRole('button', { name: 'New budget' }).click()
  await page.getByRole('dialog').getByLabel('Name').fill('Jídlo doma')
  await page.getByLabel('Amount a month').fill('4000')
  await page.getByRole('checkbox', { name: 'Jídlo' }).check()
  await page.getByRole('button', { name: 'Save budget' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.goto('/')
  await expect(steps).toContainText('3 of 4 done')
  await steps.getByRole('link', { name: /Add recurring payments/ }).click()
  await page.getByRole('button', { name: 'Add payment' }).click()
  const payment = page.getByRole('dialog')
  await payment.getByLabel('Name').fill('Oběd ve školce')
  await payment.getByLabel('Amount').fill('900')
  await payment.getByLabel('Category').selectOption({ label: 'Jídlo' })
  await payment.getByRole('button', { name: 'Save payment' }).click()
  await expect(payment).toBeHidden()
  await page.goto('/')
  await expect(page.getByRole('link', { name: /^Net worth/ })).toBeVisible()
  await expect(steps).toHaveCount(0)
  await page.getByRole('link', { name: /^Accounts 2$/ }).click()
  await expect(page).toHaveURL('/accounts')
})

import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { E2E_STATE_TYPES } from './env.ts'

// MON-69 with an invented user whose only fund opened with 10 000 Kč and is worth 12 000 Kč. The
// type is changed back at the end, so a retry starts from the same place.
test.use({ storageState: E2E_STATE_TYPES })

test('changing a type asks before the balance changes, and can be changed back', async ({
  page,
}) => {
  await page.goto('/accounts')
  await page.getByRole('link', { name: /^Fond/ }).click()
  const main = page.getByRole('main')
  const sheet = page.getByRole('dialog', { name: 'Edit account' })
  const type = sheet.getByLabel('Type')
  const open = () => page.getByRole('button', { name: 'Edit account' }).click()

  await open()
  await type.selectOption({ label: 'Savings' })
  await expect(sheet.getByText(/^The balance will come from/)).toBeVisible()
  await sheet.getByRole('button', { name: 'Save' }).click()
  const question = sheet.getByRole('alert')
  await expect(question).toContainText('from 12 000 Kč to 10 000 Kč')
  await expect(type).toHaveValue('savings')
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(violations).toEqual([])

  // Another choice takes the question away; cancelling saves nothing.
  await type.selectOption({ label: 'Crypto' })
  await expect(question).toHaveCount(0)
  await type.selectOption({ label: 'Savings' })
  await sheet.getByRole('button', { name: 'Cancel' }).click()
  await expect(sheet).toBeHidden()
  await expect(main.getByText('12 000 Kč').first()).toBeVisible()

  await open()
  await type.selectOption({ label: 'Savings' })
  await sheet.getByRole('button', { name: 'Save' }).click()
  await sheet.getByRole('button', { name: 'Change type' }).click()
  await expect(sheet).toBeHidden()
  await expect(main.getByText('Balance today')).toBeVisible()
  await expect(main.getByText('10 000 Kč').first()).toBeVisible()

  // The same money on a card is a debt with the other sign.
  await open()
  await type.selectOption({ label: 'Credit card' })
  await expect(sheet.getByLabel('Opening debt')).toHaveValue(/^[-−]10\s000$/)
  await type.selectOption({ label: 'Savings' })
  await expect(sheet.getByLabel('Opening balance')).toHaveValue(/^10\s000$/)

  // An amount typed since is kept while the sign stays.
  await sheet.getByLabel('Opening balance').fill('9000')
  await type.selectOption({ label: 'Current' })
  await expect(sheet.getByLabel('Opening balance')).toHaveValue(/^9,?000$/)
  await sheet.getByLabel('Opening balance').fill('10000')

  await type.selectOption({ label: 'Mutual fund' })
  await sheet.getByRole('button', { name: 'Save' }).click()
  await expect(question).toContainText('from 10 000 Kč to 12 000 Kč')
  await sheet.getByRole('button', { name: 'Change type' }).click()
  await expect(sheet).toBeHidden()
  await expect(main.getByText('12 000 Kč').first()).toBeVisible()
})

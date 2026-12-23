import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { E2E_STATE_EVERYDAY } from './env.ts'

// MON-78 with an invented user: 3,570 Kč in the bank, 121,060 Kč on savings and a card's debt of
// 51,800 Kč.
test.use({ storageState: E2E_STATE_EVERYDAY })

const balance = (page: Page) =>
  page.getByRole('region', { name: 'Everyday balance' })
const tiles = (page: Page) => balance(page).getByRole('listitem')

/** Turns the setting on or off in the savings account's form. */
async function countSavings(page: Page, count: boolean) {
  await page.goto('/accounts')
  await page.getByRole('link', { name: /^Rezerva/ }).click()
  await page.getByRole('button', { name: 'Edit account' }).click()
  const sheet = page.getByRole('dialog', { name: 'Edit account' })
  await sheet
    .getByRole('switch', { name: 'Count in everyday balance' })
    .setChecked(count)
  await sheet.getByRole('button', { name: 'Save' }).click()
  await expect(sheet).toBeHidden()
}

test('a savings account counts in the everyday balance once chosen', async ({
  page,
}) => {
  await countSavings(page, false)
  await page.goto('/')
  await expect(balance(page).getByText('-48,230\u00a0Kč').first()).toBeVisible()
  await expect(tiles(page)).toHaveCount(2)

  await countSavings(page, true)
  await page.goto('/')
  await expect(balance(page).getByText('72,830\u00a0Kč').first()).toBeVisible()
  // The card's debt comes last.
  await expect(tiles(page)).toContainText([
    /Banka\s*3,570/,
    /Rezerva\s*121,060/,
    /Karta\s*-51,800/,
  ])
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(violations).toEqual([])

  // It stays in its own group, and net worth is the same either way.
  const strip = page.getByRole('link', { name: /^Net worth/ })
  await expect(strip).toContainText('72,830\u00a0Kč')
  await strip.click()
  await expect(page).toHaveURL('/accounts')
  await expect(
    page
      .locator('section', {
        has: page.getByRole('heading', { name: 'Savings' }),
      })
      .getByRole('link', { name: /^Rezerva/ }),
  ).toBeVisible()
})

test('the form offers the setting only where the balance adds up transactions', async ({
  page,
}) => {
  await page.goto('/accounts')
  await page.getByRole('button', { name: 'Add account' }).first().click()
  const sheet = page.getByRole('dialog', { name: 'New account' })
  const setting = sheet.getByRole('switch', {
    name: 'Count in everyday balance',
  })
  await expect(setting).toBeChecked()
  const type = sheet.getByRole('combobox', { name: 'Type' })
  await type.selectOption({ label: 'Savings' })
  await expect(setting).not.toBeChecked()
  await type.selectOption({ label: 'Mutual fund' })
  await expect(setting).toHaveCount(0)
})

test('the total stands beside the tiles from 1100 px, and above them below', async ({
  page,
}) => {
  await page.goto('/')
  const total = balance(page).getByRole('link', { name: /^Everyday balance/ })
  const place = async (width: number) => {
    await page.setViewportSize({ width, height: 900 })
    const [a, b] = await Promise.all([
      total.boundingBox(),
      tiles(page).first().boundingBox(),
    ])
    return b!.y >= a!.y + a!.height ? 'above' : 'beside'
  }
  expect(await place(375)).toBe('above')
  expect(await place(1099)).toBe('above')
  expect(await place(1100)).toBe('beside')
})

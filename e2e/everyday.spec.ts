import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { chooseCategory } from './entry.ts'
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

// MON-110: the last 14 days under the balance.
test('a new expense moves today, and undoing it moves it back', async ({
  page,
}) => {
  await page.goto('/')
  const total = balance(page).getByRole('link', { name: /^Everyday balance/ })
  await expect(total).toContainText('Today no change')

  const add = page
    .getByRole('navigation')
    .getByRole('button', { name: 'Add transaction' })
  await expect(add).not.toHaveAttribute('aria-disabled', 'true')
  await add.click()
  const sheet = page.getByRole('dialog', { name: 'New transaction' })
  for (const digit of '250')
    await sheet.getByRole('button', { name: digit, exact: true }).click()
  await chooseCategory(sheet, 'Jídlo')
  await sheet.getByRole('button', { name: /Save expense/ }).click()
  await expect(total).toContainText('Today -250\u00a0Kč')

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(total).toContainText('Today no change')
})

test('pointing at the line shows a day, and a tap still opens Accounts', async ({
  page,
}) => {
  await page.goto('/')
  const total = balance(page).getByRole('link', { name: /^Everyday balance/ })
  const line = (await total.locator('svg').boundingBox())!
  await page.mouse.move(line.x + 2, line.y + line.height / 2)
  await expect(total).toContainText(/no change\s*Balance -?[\d,]+\u00a0Kč/)
  await expect(total).not.toContainText('Today')
  await page.mouse.move(1, 1)
  await expect(total).toContainText('Today no change')

  await total.locator('svg').tap()
  await expect(page).toHaveURL('/accounts')
})

// MON-114: the groups that have a balance for each day.
test('Accounts draws everyday and savings by day, and pointing shows one', async ({
  page,
}) => {
  await page.goto('/accounts')
  for (const name of ['Everyday', 'Savings']) {
    const group = page
      .locator('section', { has: page.getByRole('heading', { name }) })
      .last()
    await expect(group).toContainText(/\d+ [A-Z][a-z]+\s*no change/)
    const svg = group.locator('svg[viewBox="0 0 1000 100"]')
    await svg.scrollIntoViewIfNeeded()
    const line = (await svg.boundingBox())!
    await page.mouse.move(line.x + line.width / 2, line.y + 10)
    await expect(group).toContainText(/no change\s*Balance -?[\d,]+\u00a0Kč/)
    await page.mouse.move(1, 1)
    await expect(group).not.toContainText('Balance')
  }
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

test('the total takes half the row on a computer, and all of it on a phone', async ({
  page,
}) => {
  await page.goto('/')
  const total = balance(page).getByRole('link', { name: /^Everyday balance/ })
  const sizes = async (width: number) => {
    await page.setViewportSize({ width, height: 900 })
    const [all, own] = await Promise.all([
      balance(page).boundingBox(),
      total.boundingBox(),
    ])
    return { share: own!.width / all!.width, height: own!.height }
  }
  const wide = await sizes(1280)
  expect(wide.share).toBeCloseTo(0.5, 1)
  expect(wide.height).toBeGreaterThanOrEqual(280)
  expect((await sizes(375)).share).toBe(1)
})

test('in dark, the balance and what is chosen stand on brown, not on the light ink', async ({
  page,
}) => {
  const ground = (locator: Locator) =>
    locator.evaluate((el) => getComputedStyle(el).backgroundColor)
  const total = balance(page).getByRole('link', { name: /^Everyday balance/ })
  const add = page.getByRole('navigation').getByRole('button')

  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  expect(await ground(total)).toBe('rgb(69, 58, 48)')
  expect(await ground(add)).toBe('rgb(90, 76, 63)')
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(violations).toEqual([])

  await page.emulateMedia({ colorScheme: 'light' })
  expect(await ground(total)).toBe('rgb(42, 36, 32)')
  await expect.poll(() => ground(add)).toBe('rgb(42, 36, 32)')
})

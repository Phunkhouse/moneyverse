import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { categoryField, chooseCategory, searchClosed } from './entry.ts'
import { E2E_STATE_DESCRIPTIONS } from './env.ts'

// MON-113: quick add's search finds past descriptions, which bring their last category. The tests
// share one invented user; the one that saves uses a description of its own.
test.use({ storageState: E2E_STATE_DESCRIPTIONS })

async function openSearch(page: Page) {
  await page.goto('/')
  const add = page
    .getByRole('navigation')
    .getByRole('button', { name: 'Add transaction' })
  await expect(add).not.toHaveAttribute('aria-disabled', 'true')
  await add.click()
  const sheet = page.getByRole('dialog', { name: 'New transaction' })
  for (const digit of '12')
    await sheet.getByRole('button', { name: digit, exact: true }).click()
  const field = categoryField(sheet)
  await field.getByRole('button').first().click()
  const search = field.getByRole('searchbox', {
    name: 'Search descriptions and categories',
  })
  await expect(search).toBeFocused()
  return {
    sheet,
    field,
    search,
    description: sheet.getByLabel('Description (optional)'),
    rows: field
      .getByRole('group', { name: /^(Recent descriptions|Descriptions)$/ })
      .getByRole('button'),
  }
}

for (const { device, width, height } of [
  { device: 'a phone', width: 390, height: 844 },
  { device: 'a computer', width: 1280, height: 900 },
])
  test.describe(`on ${device}`, () => {
    test.use({ viewport: { width, height } })

    test('a past description fills in itself and its last category', async ({
      page,
    }) => {
      const { sheet, field, search, description, rows } = await openSearch(page)
      // The same shop written twice is one, as the last time.
      await expect(rows.first()).toHaveAccessibleName(/^toy shop Gifts/)
      await expect(rows.filter({ hasText: /toy shop/i })).toHaveCount(1)

      await search.fill('TOY')
      await expect(rows).toHaveCount(1)
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(violations).toEqual([])
      await rows.first().click()
      await searchClosed(sheet)
      await expect(description).toHaveValue('toy shop')
      const chosen = field.getByRole('button')
      await expect(chosen).toHaveAccessibleName(
        'Gifts Last used with toy shop Change',
      )

      // Both can be changed, each without the other.
      await chosen.click()
      await field
        .getByRole('button', { name: 'Groceries', exact: true })
        .click()
      await searchClosed(sheet)
      await expect(chosen).toHaveAccessibleName('Groceries Change')
      await expect(description).toHaveValue('toy shop')
      await description.fill('Kite')
      await expect(chosen).toHaveAccessibleName('Groceries Change')
      await expect(
        sheet.getByRole('button', { name: /Save expense/ }),
      ).toBeEnabled()
    })

    // MON-120
    test('the field is as high as the ones around it, whatever is chosen', async ({
      page,
    }) => {
      const { sheet, field, search, description, rows } = await openSearch(page)
      const note = sheet.getByLabel('Note (optional)')
      // Rounded: at the end of a dialog's opening, 44 px can still be 43.99999.
      const height = async (part: Locator) =>
        Math.round(((await part.boundingBox())?.height ?? 0) * 100) / 100
      const sameHeights = async () => {
        const expected = await height(description)
        expect(expected).toBeGreaterThanOrEqual(44)
        expect(await height(note)).toBe(expected)
        expect(await height(field.getByRole('button'))).toBe(expected)
      }
      await page.keyboard.press('Escape')
      await searchClosed(sheet)
      await sameHeights()

      await chooseCategory(sheet, 'Groceries')
      await sameHeights()

      // Two lines: the category and the description it came with.
      await field.getByRole('button').click()
      await search.fill('toy')
      await rows.first().click()
      await searchClosed(sheet)
      await expect(field.getByText('Last used with toy shop')).toBeVisible()
      await note.fill('For a birthday')
      await sameHeights()
    })

    test('Enter takes the highlighted match, and arrows move through the rest', async ({
      page,
    }) => {
      const { sheet, field, search, description, rows } = await openSearch(page)
      // One that starts with the text comes before one inside, and before a category.
      await page.keyboard.type('al')
      await expect(rows).toHaveCount(2)
      await expect(rows.nth(0)).toHaveAccessibleName(/^Albert Groceries/)
      await expect(rows.nth(1)).toHaveAccessibleName(/^Lunch with Albert/)
      await expect(
        field.getByText('2 descriptions, 1 category. Enter chooses Albert.'),
      ).toBeAttached()

      await page.keyboard.press('ArrowDown')
      await expect(rows.nth(1)).toBeFocused()
      await page.keyboard.press('ArrowDown')
      await expect(field.getByRole('button', { name: 'Alarm' })).toBeFocused()
      await page.keyboard.press('ArrowDown')
      await expect(field.getByRole('button', { name: 'Alarm' })).toBeFocused()
      for (let n = 0; n < 3; n++) await page.keyboard.press('ArrowUp')
      await expect(search).toBeFocused()
      await expect(search).toHaveValue('al')

      // A category that starts with it comes before a description with it inside.
      await search.fill('ala')
      await page.keyboard.press('Enter')
      await searchClosed(sheet)
      await expect(field.getByRole('button')).toHaveAccessibleName(
        'Alarm Change',
      )
      await expect(description).toHaveValue('')

      await field.getByRole('button').click()
      await page.keyboard.type('kava')
      await page.keyboard.press('Enter')
      await searchClosed(sheet)
      await expect(description).toHaveValue('Káva s Janou')
      await expect(field).toBeFocused()
    })
  })

test('a new description is offered next time, with its category', async ({
  page,
}) => {
  const what = `Kiosk ${crypto.randomUUID().slice(0, 8)}`
  const first = await openSearch(page)
  await first.field.getByRole('button', { name: 'Alarm', exact: true }).click()
  await searchClosed(first.sheet)
  await first.description.fill(what)
  await first.sheet.getByRole('button', { name: /Save expense/ }).click()
  await expect(page.getByRole('status')).toContainText(what)

  const next = await openSearch(page)
  await next.search.fill(what)
  await expect(next.rows.first()).toHaveAccessibleName(
    new RegExp(`^${what} Alarm`),
  )
})

test('an archived category is not filled in, only the description', async ({
  page,
}) => {
  const { sheet, field, search, description, rows } = await openSearch(page)
  await search.fill('day care')
  await expect(rows.first()).not.toHaveAccessibleName(/Nursery/)
  await rows.first().click()
  await searchClosed(sheet)
  await expect(description).toHaveValue('Day care')
  await expect(
    field.getByRole('button', { name: 'Search, e.g. Albert' }),
  ).toBeVisible()
  await expect(
    sheet.getByRole('button', { name: /Save expense/ }),
  ).toBeDisabled()
})

test('income has its own descriptions, and nobody sees another user’s', async ({
  page,
}) => {
  const { sheet, field, search, rows } = await openSearch(page)
  await search.fill('refund')
  await expect(rows).toHaveCount(0)
  // Another invented user's entry.
  await search.fill('pecivo')
  await expect(rows).toHaveCount(0)

  await page.keyboard.press('Escape')
  await searchClosed(sheet)
  await sheet.getByRole('radio', { name: 'Income' }).click()
  await field.getByRole('button', { name: 'Search, e.g. Salary' }).click()
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toHaveAccessibleName(/^Albert refund Salary/)
})

test.describe('without a connection', () => {
  test.use({ serviceWorkers: 'allow' })

  test('past descriptions are found too', async ({ page, context }) => {
    await page.goto('/')
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready
      if (!navigator.serviceWorker.controller)
        await new Promise((resolve) =>
          navigator.serviceWorker.addEventListener(
            'controllerchange',
            resolve,
            { once: true },
          ),
        )
    })
    await page.close()
    await context.setOffline(true)
    const offline = await context.newPage()
    await offline.goto('/')
    await expect(
      offline.getByRole('heading', { name: 'No connection', level: 1 }),
    ).toBeVisible()
    await offline.getByRole('button', { name: 'Add transaction' }).click()
    const sheet = offline.getByRole('dialog', { name: 'New transaction' })
    const field = categoryField(sheet)
    await field.getByRole('button').click()
    await field.getByRole('searchbox').fill('kava')
    await field.getByRole('button', { name: /^Káva s Janou/ }).click()
    await searchClosed(sheet)
    await expect(field.getByRole('button')).toHaveAccessibleName(
      'Groceries Last used with Káva s Janou Change',
    )
  })
})

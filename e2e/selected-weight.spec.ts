import { expect, test, type Locator, type Page } from '@playwright/test'
import { E2E_STATE_ENGLISH } from './env.ts'

// MON-118: what is chosen has the same text weight as the rest, so choosing moves nothing.

/**
 * The weight, place and size of each element, to compare before and after a choice. Rounded: at the
 * end of a dialog's opening, 44 px can still be 43.99999.
 */
const looks = (all: Locator) =>
  all.evaluateAll((elements) =>
    elements.map((e) => {
      const { x, width, height } = e.getBoundingClientRect()
      const [left, wide, high] = [x, width, height].map(
        (px) => Math.round(px * 100) / 100,
      )
      return { weight: getComputedStyle(e).fontWeight, left, wide, high }
    }),
  )

async function sameWeight(all: Locator) {
  await expect(all.first()).toBeVisible()
  const weights = (await looks(all)).map((one) => one.weight)
  expect(weights.length).toBeGreaterThan(1)
  expect(new Set(weights).size).toBe(1)
}

/** Choosing each in turn changes neither the weight nor the place of any. */
async function nothingMoves(all: Locator, choose: Locator) {
  await sameWeight(all)
  const before = await looks(all)
  for (let n = 0; n < (await choose.count()); n++) {
    await choose.nth(n).click()
    await expect.poll(() => looks(all)).toEqual(before)
  }
}

for (const { device, width, height } of [
  { device: 'a phone', width: 390, height: 844 },
  { device: 'a computer', width: 1280, height: 900 },
])
  test.describe(`on ${device}`, () => {
    test.use({ storageState: E2E_STATE_ENGLISH, viewport: { width, height } })

    test('pills keep their weight and place', async ({ page }) => {
      const pills = (within: Page | Locator) =>
        within.locator('.sf-segmented__item')
      await page.goto('/plan')
      const views = pills(page.getByRole('main'))
      await nothingMoves(views, views)

      const add = page
        .getByRole('navigation')
        .getByRole('button', { name: 'Add transaction' })
      await expect(add).not.toHaveAttribute('aria-disabled', 'true')
      await add.click()
      const kinds = pills(page.getByRole('dialog', { name: 'New transaction' }))
      await nothingMoves(kinds, kinds)
    })

    test('days of the calendar keep theirs, and only today is bold', async ({
      page,
    }) => {
      await page.goto('/plan?view=calendar')
      const days = page.locator('button[aria-pressed]:not([aria-current])')
      await nothingMoves(
        days,
        page.locator('button[aria-pressed]').filter({ hasText: /^(5|28)$/ }),
      )
      await expect(page.locator('button[aria-current=date]')).toHaveCSS(
        'font-weight',
        '600',
      )
    })

    test('names of settings with a choice have one weight', async ({
      page,
    }) => {
      for (const path of ['appearance', 'currency', 'month']) {
        await page.goto(`/settings/${path}`)
        // Its options only: the list beside it has a switch, "Hide numbers".
        await sameWeight(
          page
            .getByRole('main')
            .locator('.sf-choice:has([type=radio]) .sf-choice__label'),
        )
      }
    })

    test('the chosen option of a list is not bold', async ({ page }) => {
      await page.goto('/plan?view=calendar')
      await page.getByRole('button', { name: 'Add payment' }).first().click()
      const select = page.getByRole('dialog').getByRole('combobox').first()
      await expect(select).toBeVisible()
      const weights = await select.evaluate((e) =>
        [...(e as HTMLSelectElement).options].map(
          (option) => getComputedStyle(option).fontWeight,
        ),
      )
      expect(weights.length).toBeGreaterThan(1)
      expect(new Set(weights).size).toBe(1)
    })
  })

test('the open setting keeps its weight, and a ring marks it', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/settings')
  const link = (name: RegExp) =>
    page.getByRole('main').getByRole('listitem').getByRole('link', { name })
  const names = page.getByRole('main').locator('li a > span:nth-of-type(2)')
  await sameWeight(names)
  const before = await looks(names)
  const month = link(/^Your month/)
  // Pointing at one does not look like having it open.
  await month.hover()
  await expect(month).toHaveCSS('box-shadow', 'none')
  await month.click()
  await expect(month).toHaveAttribute('aria-current', 'page')
  await expect(month).not.toHaveCSS('box-shadow', 'none')
  expect(await looks(names)).toEqual(before)
})

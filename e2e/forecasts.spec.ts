import { expect, test, type Page } from '@playwright/test'
import { expectAccessible } from './axe.ts'
import { chooseCategory } from './entry.ts'
import { E2E_STATE_FORECASTS } from './env.ts'

// R-36, AC-17: forecasts in Plan. Their calculation is in forecasts.test.ts.
const main = (page: Page) => page.getByRole('main')
const choice = (page: Page, name: string) =>
  main(page).getByRole('radio', { name })

test('Plan offers no forecasts to someone who has none', async ({ page }) => {
  await page.goto('/plan')
  await expect(main(page).locator('[aria-busy="true"]')).toHaveCount(0)
  await expect(choice(page, 'Calendar')).toBeVisible()
  await expect(choice(page, 'Forecasts')).toHaveCount(0)
})

test.describe('with forecasts', () => {
  test.use({ storageState: E2E_STATE_FORECASTS })

  test('the running one is open, and each says its state in words', async ({
    page,
  }) => {
    await page.goto('/plan')
    await choice(page, 'Forecasts').check()
    await expect(page).toHaveURL('/plan?view=forecasts')
    const card = main(page).locator('section').first()
    const name = card.getByRole('heading', { level: 2 })
    await expect(name).toHaveText('Tickets or a pass')
    await expect(card.getByText('On track')).toBeVisible()
    await expect(
      main(page).getByRole('heading', { name: '10 purchases' }),
    ).toBeVisible()
    await expect(main(page).getByText('Ticket 9 days ago')).toBeVisible()
    await expectAccessible(page)

    // The one that ended comes last.
    const rows = main(page)
      .getByRole('listitem')
      .filter({ has: page.getByRole('button') })
    await expect(rows).toContainText([
      /Books this year\s*Too early to tell/,
      /Last year\s*It paid off/,
    ])
    await rows.last().getByRole('button').click()
    await expect(name).toHaveText('Last year')
    await expect(name).toBeFocused()
    await expect(name).toBeInViewport()
    await expect(card.getByText('It paid off')).toBeVisible()
    await expect(
      card.getByText(/^You spent 0\sKč instead of 900\sKč/),
    ).toBeVisible()
    await expect(rows.first()).toContainText('Tickets or a pass')
    await expectAccessible(page)
  })

  test('the arrow keys tell what was spent by a day, then the likely range', async ({
    page,
  }) => {
    await page.goto('/plan?view=forecasts')
    const chart = main(page).getByRole('group', { name: /^Tickets or a pass/ })
    const day = chart.getByRole('status')
    await chart.focus()
    await page.keyboard.press('ArrowLeft')
    await expect(day).toContainText(/Spent\s*1\s000\sKč/)
    // Two weeks back, before the ticket from nine days ago.
    for (let i = 0; i < 2; i++) await page.keyboard.press('ArrowLeft')
    await expect(day).toContainText(/Spent\s*900\sKč/)
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight')
    await expect(day).toContainText(/Likely range\s*about/)
    await page.keyboard.press('Escape')
    await expect(day).toBeEmpty()
    // The same for screen readers, as a table that says what the line is compared with.
    await expect(chart.getByRole('table')).toContainText(
      /Yearly pass 10\s000\sKč/,
    )
  })

  test('nothing reaches past a phone 320 px wide', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 })
    await page.goto('/plan?view=forecasts')
    const fits = async () =>
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(320)
    const chart = main(page).getByRole('group', { name: /spending day by day/ })
    await expect(chart).toBeVisible()
    await fits()
    // All three choices are in view, without scrolling the switch.
    for (const name of ['Budgets', 'Calendar', 'Forecasts'])
      await expect(
        main(page).locator('label').filter({ hasText: name }),
      ).toBeInViewport({ ratio: 1 })
    // The day's note stays on the screen at both ends.
    await chart.focus()
    for (const key of ['ArrowLeft', 'ArrowRight'])
      for (let i = 0; i < 54; i++) {
        await page.keyboard.press(key)
        const tip = (await chart.getByRole('status').boundingBox())!
        expect(tip.x).toBeGreaterThanOrEqual(0)
        expect(tip.x + tip.width).toBeLessThanOrEqual(320)
      }
    await fits()
  })

  // Last: it changes the user's spending.
  test('a new transaction changes the forecast at once', async ({ page }) => {
    await page.goto('/plan?view=forecasts')
    const card = main(page).locator('section').first()
    await expect(card.getByText('On track')).toBeVisible()
    const add = page
      .getByRole('navigation')
      .getByRole('button', { name: 'Add transaction' })
    await expect(add).not.toHaveAttribute('aria-disabled', 'true')
    await add.click()
    const sheet = page.getByRole('dialog', { name: 'New transaction' })
    for (const digit of '20000')
      await sheet.getByRole('button', { name: digit, exact: true }).click()
    await chooseCategory(sheet, 'Tickets')
    await sheet.getByRole('button', { name: /Save expense/ }).click()
    await expect(sheet).toBeHidden()
    await expect(card.getByText('It didn’t pay off')).toBeVisible()
    await expect(card.getByText(/^Spending reached 10\s000\sKč/)).toBeVisible()
    await expect(
      main(page).getByRole('heading', { name: '11 purchases' }),
    ).toBeVisible()
  })
})

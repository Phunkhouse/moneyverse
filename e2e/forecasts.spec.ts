import { expect, test, type Page } from '@playwright/test'
import { expectAccessible } from './axe.ts'
import { chooseCategory } from './entry.ts'
import { E2E_STATE_FORECASTS } from './env.ts'
import { addDays } from '../src/server/money/calendar.ts'
import { todayInPrague } from '../src/ui/format.ts'

// R-36, AC-17: forecasts in Plan. Their calculation is in forecasts.test.ts.
const main = (page: Page) => page.getByRole('main')
const choice = (page: Page, name: string) =>
  main(page).getByRole('radio', { name })

/** A year from today against 1 000 Kč, in the open sheet. */
async function fillNew(page: Page, name: string, category: string) {
  const sheet = page.getByRole('dialog', { name: 'New forecast' })
  await sheet.getByLabel('Name').fill(name)
  await sheet.getByLabel('Category to follow').selectOption(category)
  await sheet.getByLabel('Compare with').fill('Short pass')
  await sheet.getByLabel('Cost to beat (CZK)').fill('1,000')
  await sheet.getByRole('button', { name: 'Save forecast' }).click()
  await expect(sheet).toBeHidden()
}

const day = (iso: string) => {
  const [year, month, date] = iso.split('-')
  return `${date}/${month}/${year}`
}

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

  test('what is missing or wrong is said where it belongs', async ({
    page,
  }) => {
    await page.goto('/plan?view=forecasts')
    await main(page).getByRole('button', { name: 'New forecast' }).click()
    const sheet = page.getByRole('dialog', { name: 'New forecast' })
    const name = sheet.getByLabel('Name')
    const start = sheet.getByRole('textbox', { name: 'Starts' })
    await expect(name).toBeFocused()
    await sheet.getByLabel('Months').fill('25')
    await start.fill('01/01/1026')
    await start.blur()
    await sheet.getByRole('button', { name: 'Save forecast' }).click()
    for (const reason of [
      'Enter a name.',
      'Choose a category.',
      'Enter what you compare it with.',
      'Enter a cost above zero.',
      'Enter a valid date from 1970 to 2099.',
      'Enter a whole number from 1 to 24.',
    ])
      await expect(sheet.getByText(reason)).toBeVisible()
    await expect(name).toBeFocused()
    await expectAccessible(page)
  })

  test('one is set up, changed and deleted, each with Undo', async ({
    page,
  }) => {
    const today = todayInPrague()
    await page.goto('/plan?view=forecasts')
    const sheet = page.getByRole('dialog', { name: /forecast$/ })
    const save = sheet.getByRole('button', { name: 'Save forecast' })
    const name = sheet.getByLabel('Name')
    const follow = sheet.getByLabel('Category to follow')
    const start = sheet.getByRole('textbox', { name: 'Starts' })
    const months = sheet.getByLabel('Months')
    const undo = page.getByRole('button', { name: 'Undo' })
    const card = main(page).locator('section').first()
    const title = card.getByRole('heading', { level: 2 })

    await main(page).getByRole('button', { name: 'New forecast' }).click()
    // Two months a round from 94 days ago: the first has ended, with 6 tickets for 600 Kč.
    await name.fill('Tickets again')
    await follow.selectOption('Tickets')
    await sheet.getByLabel('Compare with').fill('Short pass')
    await sheet.getByLabel('Cost to beat (CZK)').fill('650')
    await start.fill(day(addDays(today, -94)))
    await start.blur()
    await months.fill('2')
    await expect(
      sheet.getByRole('switch', { name: 'Start again when it ends' }),
    ).toBeChecked()
    await expectAccessible(page)
    await save.click()
    await expect(sheet).toBeHidden()
    await expect(title).toHaveText('Tickets again')
    const past = main(page)
      .locator('section')
      .filter({
        has: page.getByRole('heading', { name: 'Past rounds' }),
      })
    await expect(past.getByRole('listitem')).toHaveCount(1)
    await expect(past).toContainText(/It paid off\s*50\sKč saved/)
    await expectAccessible(page)

    // A new cost leaves the finished round; another length says that it does not.
    const edit = card.getByRole('button', { name: 'Edit' })
    const warning = sheet.getByText('Finished rounds will be recalculated too.')
    await edit.click()
    await sheet.getByLabel('Cost to beat (CZK)').fill('100')
    await expect(warning).toHaveCount(0)
    await months.fill('3')
    await expect(warning).toBeVisible()
    await months.fill('2')
    await expect(warning).toHaveCount(0)
    await sheet.getByRole('switch').uncheck()
    await save.click()
    await expect(sheet).toBeHidden()
    await expect(card.getByText('It didn’t pay off')).toBeVisible()
    await expect(past).toContainText(/It paid off\s*50\sKč saved/)
    // Stopped, it still finishes the round it is in.
    await expect(
      main(page).getByText(/This forecast doesn’t repeat\./),
    ).toBeVisible()
    await undo.click()
    await expect(card.getByText('It didn’t pay off')).toHaveCount(0)

    await edit.click()
    await sheet.getByRole('button', { name: 'Delete forecast' }).click()
    await expect(sheet).toBeHidden()
    await expect(title).toHaveText('Tickets or a pass')
    await undo.click()
    await expect(title).toHaveText('Tickets again')
    await edit.click()
    await sheet.getByRole('button', { name: 'Delete forecast' }).click()
    await expect(title).toHaveText('Tickets or a pass')
  })

  // Last: it changes the user's spending.
  test('a new transaction changes the forecast at once', async ({ page }) => {
    await page.goto('/plan?view=forecasts')
    const card = main(page).locator('section').first()
    await main(page).getByRole('button', { name: 'New forecast' }).click()
    await fillNew(page, 'From today', 'Tickets')
    await expect(card.getByText('Too early to tell')).toBeVisible()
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
    await expect(card.getByText(/^Spending reached 1\s000\sKč/)).toBeVisible()
    // Every forecast of the category counts it.
    await main(page)
      .getByRole('button', { name: /^Tickets or a pass/ })
      .click()
    await expect(card.getByText(/^Spending reached 10\s000\sKč/)).toBeVisible()
    await expect(
      main(page).getByRole('heading', { name: '11 purchases' }),
    ).toBeVisible()
  })
})

test('without a forecast, the view explains it and sets one up', async ({
  page,
}) => {
  await page.goto('/plan')
  await choice(page, 'Forecasts').check()
  const empty = main(page).getByText('Would another way cost less?')
  await expect(empty).toBeVisible()
  await expectAccessible(page)
  await main(page).getByRole('button', { name: 'New forecast' }).click()
  await fillNew(page, 'Eating out', 'Jídlo')
  const card = main(page).locator('section').first()
  await expect(card.getByText('Too early to tell')).toBeVisible()
  // The only one, so the user's data ends as it was.
  await card.getByRole('button', { name: 'Edit' }).click()
  await page.getByRole('button', { name: 'Delete forecast' }).click()
  await expect(empty).toBeVisible()
})

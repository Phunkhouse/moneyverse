import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { addMonths, todayInPrague } from '../src/server/money/calendar.ts'
import { E2E_STATE_REMINDERS } from './env.ts'

// R-9 with invented data: three funds with a value from two months ago, asking monthly, twice a
// year and never. Every change is undone, so the order and retries don't matter.
test.use({ storageState: E2E_STATE_REMINDERS })

const lastValue = addMonths(todayInPrague().slice(0, 7), -2)
const monthName = (month: string) =>
  new Intl.DateTimeFormat('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${month}-01T00:00:00Z`))

test('only accounts that are due are in the reminder and among the fields', async ({
  page,
}) => {
  await page.goto('/')
  await expect(
    page.getByText(/^1 investment needs its/).filter({ visible: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Enter', exact: true }).click()

  const sheet = page.getByRole('dialog', { name: 'Investment values' })
  await expect(sheet.getByRole('textbox')).toHaveCount(1)
  await expect(sheet.getByLabel('Fond měsíční')).toBeFocused()
  await expect(sheet.getByText('0 of 1 entered')).toBeVisible()
  await expect(
    sheet.getByText(
      `Twice a year · next for ${monthName(addMonths(lastValue, 6))}`,
    ),
  ).toBeVisible()
  await expect(sheet.getByText('No reminder')).toBeVisible()
  // Contrast is measured on the settled sheet; endless animations never end (`a11y.spec.ts`).
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        (a) =>
          a.timeline !== document.timeline ||
          a.effect?.getTiming().iterations === Infinity ||
          a.playState !== 'running',
      ),
  )
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(violations).toEqual([])

  // One can be entered anyway: it moves among the fields, with the focus in its own.
  await sheet
    .getByRole('button', { name: 'Enter now: Penzijní spoření' })
    .click()
  const pension = sheet.getByLabel('Penzijní spoření')
  await expect(pension).toBeFocused()
  await expect(sheet.getByText('0 of 2 entered')).toBeVisible()
  await pension.fill('12 000')
  await sheet.getByRole('button', { name: /Save .+ values/ }).click()
  const status = page.getByRole('status')
  await status
    .filter({ hasText: 'Saved 1 value' })
    .getByRole('button', { name: 'Undo' })
    .click()
  await expect(status.filter({ hasText: 'Undone' })).toBeVisible()
})

test('how often an account asks is set on its page, with Undo', async ({
  page,
}) => {
  await page.goto('/accounts')
  await page.getByRole('link', { name: /^Fond měsíční/ }).click()
  const main = page.getByRole('main')
  const often = (name: string) => main.getByRole('radio', { name, exact: true })
  const missing = main.getByText(/value is missing/)
  await expect(often('Monthly')).toBeChecked()
  await expect(missing).toBeVisible()

  // Counted from the last value, so nothing is due any more.
  await often('Every 3 months').check()
  await expect(
    main.getByText(
      `The next value is due for ${monthName(addMonths(lastValue, 3))}.`,
    ),
  ).toBeVisible()
  await expect(missing).toHaveCount(0)

  const message = (name: string) =>
    page.getByRole('status').filter({ hasText: `Value reminder: ${name}` })
  await expect(message('Every 3 months')).toBeVisible()
  await page.reload()
  await expect(often('Every 3 months')).toBeChecked()

  await often('Monthly').check()
  await expect(missing).toBeVisible()
  await often('Never').check()
  await expect(missing).toHaveCount(0)
  await expect(
    main.getByText(/^This account never asks for a value/),
  ).toBeVisible()
  // By its words: the message before it may still be fading out.
  await message('Never').getByRole('button', { name: 'Undo' }).click()
  await expect(often('Monthly')).toBeChecked()
  await expect(missing).toBeVisible()
})

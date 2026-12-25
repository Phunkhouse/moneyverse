import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import {
  addDays,
  firstDayOf,
  lastDayOf,
  monthOf,
  todayInPrague,
} from '../src/server/money/calendar.ts'
import { formatsFor, type IsoDate } from '../src/ui/format.ts'
import { E2E_STATE_MONTH } from './env.ts'

const { formatDayMonth, formatMoney, formatMonthName, formatPeriod } =
  formatsFor('en')

test.use({ storageState: E2E_STATE_MONTH })

/** Holds back every save, so the next choice comes while one is on its way. */
const slowSaves = (page: Page) =>
  page.route('**/settings/month', async (route) => {
    if (route.request().method() === 'POST')
      await new Promise((resolve) => setTimeout(resolve, 600))
    await route.continue()
  })

test('a month can start on a set day, and every screen follows (R-31)', async ({
  page,
}) => {
  const today = todayInPrague()
  // Today, or the nearest day that can be chosen.
  const start = Math.min(28, Math.max(2, Number(today.slice(8))))
  const spentWith = (monthStart: number) =>
    formatMoney(
      monthOf(addDays(today, -1), monthStart) === monthOf(today, monthStart)
        ? 40_000
        : 10_000,
      'CZK',
    )
  const month = monthOf(today, start)
  const period = formatPeriod(
    firstDayOf(month, start) as IsoDate,
    lastDayOf(month, start) as IsoDate,
  )
  const main = page.getByRole('main')

  await page.goto('/')
  await expect(main.getByText(spentWith(1)).first()).toBeVisible()

  await page.goto('/settings/month')
  const calendar = main.getByRole('radio', { name: 'Calendar month' })
  const day = main.getByRole('radio', { name: String(start), exact: true })
  await expect(calendar).toBeChecked()
  await day.check()
  await expect(
    main.getByRole('img', { name: `${period}, today is` }),
  ).toBeVisible()
  await expect(calendar).not.toBeChecked()
  await expect(page.getByText(/^Saved: From the/).first()).toBeVisible()
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(violations).toEqual([])

  await page.goto('/settings')
  await expect(
    main.getByText(new RegExp(`^From the ${start}(st|nd|rd|th)$`)),
  ).toBeVisible()
  await page.goto('/')
  await expect(main.getByText(period)).toBeVisible()
  await expect(main.getByText(spentWith(start)).first()).toBeVisible()
  await expect(
    main.getByText(`${formatMonthName(month)} spending`),
  ).toBeVisible()

  await page.goto('/charts')
  await expect(main.getByText(period)).toBeVisible()

  // The values are for the end of the user's last month, and due from this one's first day.
  await page.goto('/accounts')
  await page.getByRole('button', { name: 'Enter', exact: true }).click()
  const first = firstDayOf(month, start)
  await expect(
    page.getByText(
      `Values as of ${formatDayMonth(addDays(first, -1) as IsoDate)}`,
    ),
  ).toBeVisible()
  await expect(
    page.getByText(`Due from ${formatDayMonth(first as IsoDate)}.`),
  ).toBeVisible()

  // Back to the calendar month, and Undo returns the set day.
  await page.goto('/settings/month')
  await calendar.check()
  await expect(page.getByText('Saved: Calendar month').first()).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(day).toBeChecked()

  // Arrow keys choose every day they pass, and only the last one is saved.
  let saves = 0
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.headers()['next-action']) saves++
  })
  await expect(page.getByText('Saved: Calendar month').first()).toBeHidden()
  await calendar.focus()
  await page.keyboard.press('Space')
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight')
  await expect(
    main.getByRole('radio', { name: '4', exact: true }),
  ).toBeChecked()
  await expect(page.getByText('Saved: From the 4th').first()).toBeVisible()
  expect(saves).toBe(1)
  await page.reload()
  await expect(
    main.getByRole('radio', { name: '4', exact: true }),
  ).toBeChecked()
})

test('of days chosen quickly, the last one is saved, and Undo goes one step back', async ({
  page,
}) => {
  const main = page.getByRole('main')
  const day = (name: string) => main.getByRole('radio', { name, exact: true })
  // Shown, and once more for screen readers.
  const saved = (name: string) =>
    page.getByText(`Saved: From the ${name}`).first()

  await page.goto('/settings/month')
  await day('3').check()
  await expect(saved('3rd')).toBeVisible()
  await page.reload()
  await expect(day('3')).toBeChecked()

  await slowSaves(page)
  await day('10').check()
  await day('3').check()
  await expect(saved('10th')).toBeVisible()
  await expect(saved('3rd')).toBeVisible()
  await page.reload()
  await expect(day('3')).toBeChecked()

  await day('10').check()
  await day('12').check()
  await expect(saved('12th')).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(day('10')).toBeChecked()
  await page.reload()
  await expect(day('10')).toBeChecked()
})

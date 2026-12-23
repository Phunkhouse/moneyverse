import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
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

  await page.goto('/settings')
  await expect(main.getByText('Calendar month')).toBeVisible()

  await page
    .getByRole('button', { name: 'Change the start of the month' })
    .click()
  const sheet = page.getByRole('dialog', { name: 'Your month' })
  await sheet.getByRole('radio', { name: 'Starts on a set day' }).check()
  await sheet.getByRole('button', { name: 'Save' }).click()
  await expect(sheet.getByText('Pick the day your month starts.')).toBeVisible()
  await sheet.getByRole('radio', { name: String(start), exact: true }).check()
  await expect(sheet.getByText(period)).toBeVisible()
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(violations).toEqual([])
  await sheet.getByRole('button', { name: 'Save' }).click()
  await expect(sheet).toBeHidden()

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
  await page.goto('/settings')
  await page
    .getByRole('button', { name: 'Change the start of the month' })
    .click()
  await sheet.getByRole('radio', { name: 'Calendar month' }).check()
  await sheet.getByRole('button', { name: 'Save' }).click()
  await expect(main.getByText('Calendar month')).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(
    main.getByText(new RegExp(`^From the ${start}(st|nd|rd|th)$`)),
  ).toBeVisible()
})

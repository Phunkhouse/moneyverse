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
  formatsFor('cs')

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

  await page.goto('/nastaveni')
  await expect(main.getByText('Kalendářní měsíc')).toBeVisible()

  await page.getByRole('button', { name: 'Změnit začátek měsíce' }).click()
  const sheet = page.getByRole('dialog', { name: 'Váš měsíc' })
  await sheet.getByRole('radio', { name: 'Začíná v určitý den' }).check()
  await sheet.getByRole('button', { name: 'Uložit' }).click()
  await expect(sheet.getByText('Vyberte den, kdy měsíc začíná.')).toBeVisible()
  await sheet.getByRole('radio', { name: `${start}.`, exact: true }).check()
  await expect(sheet.getByText(period)).toBeVisible()
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(violations).toEqual([])
  await sheet.getByRole('button', { name: 'Uložit' }).click()
  await expect(sheet).toBeHidden()

  await expect(main.getByText(`Od ${start}. dne`)).toBeVisible()
  await page.goto('/')
  await expect(main.getByText(period)).toBeVisible()
  await expect(main.getByText(spentWith(start)).first()).toBeVisible()
  await expect(
    main.getByText(`Výdaje za ${formatMonthName(month).toLowerCase()}`),
  ).toBeVisible()

  await page.goto('/grafy')
  await expect(main.getByText(period)).toBeVisible()

  // The values are for the end of the user's last month, and due from this one's first day.
  await page.goto('/ucty')
  await page.getByRole('button', { name: 'Zadat', exact: true }).click()
  const first = firstDayOf(month, start)
  await expect(
    page.getByText(
      `Hodnoty k ${formatDayMonth(addDays(first, -1) as IsoDate)}`,
    ),
  ).toBeVisible()
  await expect(
    page.getByText(`Zadávají se od ${formatDayMonth(first as IsoDate)}.`),
  ).toBeVisible()

  // Back to the calendar month, and Undo returns the set day.
  await page.goto('/nastaveni')
  await page.getByRole('button', { name: 'Změnit začátek měsíce' }).click()
  await sheet.getByRole('radio', { name: 'Kalendářní měsíc' }).check()
  await sheet.getByRole('button', { name: 'Uložit' }).click()
  await expect(main.getByText('Kalendářní měsíc')).toBeVisible()
  await page.getByRole('button', { name: 'Zpět' }).click()
  await expect(main.getByText(`Od ${start}. dne`)).toBeVisible()
})

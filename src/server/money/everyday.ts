// The everyday balance (ADR 0020): the money for daily life, which Přehled shows first. Which
// accounts count, their sum, and both by day.
import { balancesByDay, type DayBalance } from './by-day.ts'
import type { Display } from './display.ts'
import type { Transaction } from './ledger.ts'
import type { RateBook } from './rates.ts'
import { computeNetWorth, type AccountSeries } from './reports.ts'
import { isEveryday, type Currency, type Day, type Month } from './types.ts'

/** How many days the balance's line has, today last (MON-110). */
export const TREND_DAYS = 14

export type EverydayBalance<T> = {
  /** The accounts it is made of: as given, credit cards last; each by day in its own currency. */
  items: (T & { days: DayBalance[] })[]
  currency: Currency
  /** The sum today, a debt subtracted, in the currency shown. */
  total: number
  /** The sum by day, from the first account on. */
  days: DayBalance[]
  estimated: boolean
  /** Some account has no known rate and is not in the sum. */
  missingRate: boolean
}

/**
 * The everyday balance today, in the running `month`, or null without any account in it. Archived
 * accounts never count, and neither do those that have not opened yet. `transactions` are at least
 * those of the last `TREND_DAYS` days.
 */
export function everydayBalance<T extends AccountSeries>(
  series: T[],
  transactions: Transaction[],
  { today, month }: { today: Day; month: Month },
  book: RateBook,
  display: Display,
): EverydayBalance<T> | null {
  const counted = series
    .filter(
      ({ account, months }) =>
        !account.archived &&
        isEveryday(account) &&
        months.some((m) => m.month === month),
    )
    .sort(
      (a, b) =>
        Number(a.account.type === 'credit_card') -
        Number(b.account.type === 'credit_card'),
    )
  if (counted.length === 0) return null

  const now = computeNetWorth(counted, [month])[0]
  const { accounts, sum } = balancesByDay(
    counted,
    transactions,
    { today, month, count: TREND_DAYS },
    book,
    display,
  )
  return {
    items: counted.map((item, i) => ({ ...item, days: accounts[i] })),
    currency: display.currency,
    total: display.inMonth(now.totalCzk, month),
    days: sum,
    estimated: now.estimated || display.estimatedIn(month),
    missingRate: now.missingRate,
  }
}

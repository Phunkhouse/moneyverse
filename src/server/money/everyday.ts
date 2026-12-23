// The everyday balance (ADR 0020): the money for daily life, which Přehled shows first. Which
// accounts count, and their sum by month.
import type { Display } from './display.ts'
import { computeNetWorth, type AccountSeries } from './reports.ts'
import { isEveryday, type Currency, type Month } from './types.ts'

export type EverydayBalance<T> = {
  /** The accounts it is made of: as given, credit cards last. */
  items: T[]
  currency: Currency
  /** The sum today, a debt subtracted, in the currency shown. */
  total: number
  /** The sum at the end of each month since the first account, today for the last one. */
  trend: number[]
  estimated: boolean
  /** Some account has no known rate and is not in the sum. */
  missingRate: boolean
}

/**
 * The everyday balance over `months`, the running one last, or null without any account in it.
 * Archived accounts never count, and neither do those that have not opened yet.
 */
export function everydayBalance<T extends AccountSeries>(
  series: T[],
  months: Month[],
  display: Display,
): EverydayBalance<T> | null {
  const current = months.at(-1)!
  const items = series
    .filter(
      ({ account, months: own }) =>
        !account.archived &&
        isEveryday(account) &&
        own.some((m) => m.month === current),
    )
    .sort(
      (a, b) =>
        Number(a.account.type === 'credit_card') -
        Number(b.account.type === 'credit_card'),
    )
  if (items.length === 0) return null
  const sums = computeNetWorth(items, months)
  const first = months.findIndex((month) =>
    items.some((i) => i.months.some((m) => m.month === month)),
  )
  const trend = sums
    .slice(first)
    .map((m) => display.inMonth(m.totalCzk, m.month))
  const now = sums.at(-1)!
  return {
    items,
    currency: display.currency,
    total: trend.at(-1)!,
    trend,
    estimated: now.estimated || display.estimatedIn(current),
    missingRate: now.missingRate,
  }
}

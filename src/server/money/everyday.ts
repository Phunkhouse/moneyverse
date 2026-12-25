// The everyday balance (ADR 0020): the money for daily life, which Přehled shows first. Which
// accounts count, their sum, and both by day.
import { addDays } from './calendar.ts'
import type { Display } from './display.ts'
import type { Transaction } from './ledger.ts'
import type { RateBook } from './rates.ts'
import {
  computeNetWorth,
  convertToCzk,
  flowFor,
  type AccountSeries,
} from './reports.ts'
import { isEveryday, type Currency, type Day, type Month } from './types.ts'

/** How many days the balance's line has, today last (MON-110). */
export const TREND_DAYS = 14

/** The first day whose entries `everydayBalance` needs: also the first day's change is shown. */
export const trendFrom = (today: Day): Day => addDays(today, 1 - TREND_DAYS)

export type DayBalance = {
  day: Day
  /** The balance at the end of the day. */
  minor: number
  /** Against the day before; null on the very first day. */
  change: number | null
}

export type EverydayBalance<T> = {
  /** The accounts it is made of: as given, credit cards last; each by day in its own currency. */
  items: (T & { days: DayBalance[] })[]
  currency: Currency
  /** The sum today, a debt subtracted, in the currency shown. */
  total: number
  /**
   * The sum by day, from the first account on. Every day is at today's rate, so only money moves
   * it: a day without entries keeps the balance of the one before.
   */
  days: DayBalance[]
  estimated: boolean
  /** Some account has no known rate and is not in the sum. */
  missingRate: boolean
}

/** Each day's balance with its change; the day before the first shown one only gives the change. */
const withChanges = (balances: { day: Day; minor: number }[]): DayBalance[] =>
  balances
    .map(({ day, minor }, i) => ({
      day,
      minor,
      change: i === 0 ? null : minor - balances[i - 1].minor,
    }))
    .slice(-TREND_DAYS)

/**
 * The everyday balance today, in the running `month`, or null without any account in it. Archived
 * accounts never count, and neither do those that have not opened yet. `transactions` are at least
 * those since `trendFrom(today)`.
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

  // One more day than shown, for the first one's change.
  const days = Array.from({ length: TREND_DAYS + 1 }, (_, i) =>
    addDays(today, i - TREND_DAYS),
  )
  /** Back from today's balance, without what came later; no balance before the account opened. */
  const byAccount = counted.map(({ account, months }) => {
    const now = months.find((m) => m.month === month)!.minor
    const flows = transactions
      .filter((tx) => tx.date <= today)
      .map((tx) => ({ date: tx.date, amount: flowFor(tx, account.id) }))
    return days
      .filter((day) => day >= account.openedOn || day === today)
      .map((day) => ({
        day,
        minor: flows.reduce(
          (left, { date, amount }) => (date > day ? left - amount : left),
          now,
        ),
      }))
  })

  const now = computeNetWorth(counted, [month])[0]
  const total = display.inMonth(now.totalCzk, month)
  /**
   * The sum of a day at today's rate. By currency first, so that a transfer between two accounts in
   * euros cannot change it by rounding.
   */
  const sumOn = (day: Day) => {
    const sums = new Map<Currency, number>()
    counted.forEach(({ account }, i) => {
      const own = byAccount[i].find((b) => b.day === day)
      if (own)
        sums.set(
          account.currency,
          (sums.get(account.currency) ?? 0) + own.minor,
        )
    })
    const czk = [...sums].reduce(
      (sum, [currency, minor]) =>
        sum + (convertToCzk(book, minor, currency, today).czk ?? 0),
      0,
    )
    return display.onDay(czk, today)
  }
  // From the total, whose accounts are rounded one by one, so that the last day is the same number.
  const rounding = total - sumOn(today)
  const first = byAccount.map((own) => own[0].day).sort()[0]
  return {
    items: counted.map((item, i) => ({
      ...item,
      days: withChanges(byAccount[i]),
    })),
    currency: display.currency,
    total,
    days: withChanges(
      days
        .filter((day) => day >= first)
        .map((day) => ({ day, minor: sumOn(day) + rounding })),
    ),
    estimated: now.estimated || display.estimatedIn(month),
    missingRate: now.missingRate,
  }
}

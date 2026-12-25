// Balances at the end of each day, worked back from today's by the entries since (ADR 0020).
import { addDays } from './calendar.ts'
import type { Display } from './display.ts'
import type { Transaction } from './ledger.ts'
import type { RateBook } from './rates.ts'
import { convertToCzk, flowFor, type AccountSeries } from './reports.ts'
import {
  ACCOUNT_GROUP,
  type AccountGroup,
  type Currency,
  type Day,
  type Month,
} from './types.ts'

export type DayBalance = {
  day: Day
  /** The balance at the end of the day. */
  minor: number
  /** Against the day before; null on the very first day. */
  change: number | null
}

/** The first of the last `count` days: entries since then are all `balancesByDay` needs. */
export const firstOfDays = (today: Day, count: number): Day =>
  addDays(today, 1 - count)

export type ByDay = {
  /** Each account in its own currency, in the order given. */
  accounts: DayBalance[][]
  /**
   * Their sum in the currency shown, from the first account on. Every day is at today's rate, so
   * only money moves it: a day without entries keeps the balance of the one before.
   */
  sum: DayBalance[]
}

/**
 * The last `count` days, today last, of `series`: accounts with a balance in the running `month`.
 * Accounts without a known rate are not in the sum. `transactions` are at least those since
 * `firstOfDays(today, count)`.
 */
export function balancesByDay(
  series: AccountSeries[],
  transactions: Transaction[],
  { today, month, count }: { today: Day; month: Month; count: number },
  book: RateBook,
  display: Display,
): ByDay {
  /** With its change; the day before the first shown one only gives the change. */
  const withChanges = (balances: { day: Day; minor: number }[]): DayBalance[] =>
    balances
      .map(({ day, minor }, i) => ({
        day,
        minor,
        change: i === 0 ? null : minor - balances[i - 1].minor,
      }))
      .slice(-count)

  // One more day than shown, for the first one's change.
  const days = Array.from({ length: count + 1 }, (_, i) =>
    addDays(today, i - count),
  )
  const now = series.map(({ months }) => months.find((m) => m.month === month)!)
  /** Back from today's balance, without what came later; no balance before the account opened. */
  const accounts = series.map(({ account }, i) => {
    const flows = transactions
      .filter((tx) => tx.date <= today)
      .map((tx) => ({ date: tx.date, amount: flowFor(tx, account.id) }))
    return days
      .filter((day) => day >= account.openedOn || day === today)
      .map((day) => ({
        day,
        minor: flows.reduce(
          (left, { date, amount }) => (date > day ? left - amount : left),
          now[i].minor,
        ),
      }))
  })

  /** By currency first, so that a transfer between two accounts in euros cannot change it by rounding. */
  const sumOn = (day: Day) => {
    const sums = new Map<Currency, number>()
    series.forEach(({ account }, i) => {
      const own = accounts[i].find((b) => b.day === day)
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
  // The total shown rounds account by account; the last day has to be the same number.
  const total = display.inMonth(
    now.reduce((sum, m) => sum + (m.czk ?? 0), 0),
    month,
  )
  const rounding = total - sumOn(today)
  const first = accounts.map((own) => own[0].day).sort()[0]
  return {
    accounts: accounts.map(withChanges),
    sum: withChanges(
      days
        .filter((day) => day >= first)
        .map((day) => ({ day, minor: sumOn(day) + rounding })),
    ),
  }
}

/** How many days the groups' lines on Účty have (MON-114). */
export const GROUP_DAYS = 30

/**
 * Everyday and savings by day, for the accounts net worth counts. Investments and pensions have
 * values by month, without a day, so they are not here.
 */
export function groupsByDay(
  counted: AccountSeries[],
  transactions: Transaction[],
  { today, month }: { today: Day; month: Month },
  book: RateBook,
  display: Display,
): Partial<Record<AccountGroup, DayBalance[]>> {
  const of = (group: AccountGroup) =>
    balancesByDay(
      counted.filter(
        ({ account, months }) =>
          ACCOUNT_GROUP[account.type] === group &&
          months.some((m) => m.month === month),
      ),
      transactions,
      { today, month, count: GROUP_DAYS },
      book,
      display,
    ).sum
  return { everyday: of('everyday'), savings: of('savings') }
}

// Net worth by week, for the line on Přehled (MON-114).
import { addDays, daysBetween, lastDayOf } from './calendar.ts'
import type { Display } from './display.ts'
import type { Transaction } from './ledger.ts'
import type { RateBook } from './rates.ts'
import { convertToCzk, flowFor, type AccountSeries } from './reports.ts'
import { VALUE_TRACKED, type Day, type MonthStart } from './types.ts'

/** How far back the line goes. */
export const WEEKS = 52

/** An account's balance on any day from its opening to today, in its own currency. */
export function balanceOn(
  { account, months }: AccountSeries,
  transactions: Transaction[],
  today: Day,
  monthStart: MonthStart,
): (day: Day) => number {
  if (!VALUE_TRACKED.has(account.type)) {
    const flows = transactions
      .map((tx) => ({ date: tx.date, amount: flowFor(tx, account.id) }))
      .filter((f) => f.amount !== 0)
    return (day) =>
      flows.reduce(
        (sum, { date, amount }) => (date <= day ? sum + amount : sum),
        account.openingBalanceMinor,
      )
  }
  // Values have a month and no day, so between two of them the balance moves evenly: a jump on some
  // day would be made up.
  const known = [
    { day: account.openedOn, minor: account.openingBalanceMinor },
    ...months.map(({ month, minor }) => {
      const last = lastDayOf(month, monthStart)
      return { day: last < today ? last : today, minor }
    }),
  ]
  return (day) => {
    const next = known.findIndex((k, i) => i > 0 && k.day >= day)
    if (next < 0) return known.at(-1)!.minor
    const [a, b] = [known[next - 1], known[next]]
    const length = daysBetween(a.day, b.day)
    if (length === 0) return b.minor
    return (
      a.minor +
      Math.round(((b.minor - a.minor) * daysBetween(a.day, day)) / length)
    )
  }
}

/**
 * Net worth today and every seventh day before it, oldest first, from the first account's opening
 * and at most `WEEKS` back; each at its own day's rates, as net worth by month is. `counted` have
 * every month since their opening. Accounts without a known rate are left out, as in the total.
 */
export function netWorthByWeek(
  counted: AccountSeries[],
  transactions: Transaction[],
  { today, monthStart }: { today: Day; monthStart: MonthStart },
  book: RateBook,
  display: Display,
): number[] {
  // An account that opens later has no months yet.
  const accounts = counted
    .filter(({ months }) => months.length > 0)
    .map((one) => ({
      account: one.account,
      on: balanceOn(one, transactions, today, monthStart),
    }))
  return Array.from({ length: WEEKS + 1 }, (_, i) =>
    addDays(today, (i - WEEKS) * 7),
  ).flatMap((day) => {
    const open = accounts.filter(
      ({ account }) => account.openedOn <= day || day === today,
    )
    if (open.length === 0) return []
    const czk = open.reduce(
      (sum, { account, on }) =>
        sum + (convertToCzk(book, on(day), account.currency, day).czk ?? 0),
      0,
    )
    return [display.onDay(czk, day)]
  })
}

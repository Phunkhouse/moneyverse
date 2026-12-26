// Net worth and every account in it by day, for the graph on Grafy (MON-119), and by month, for the
// change on Přehled (MON-115).
import { balanceOn } from './by-week.ts'
import { addDays, daysBetween, monthOf, monthsBefore } from './calendar.ts'
import type { Display } from './display.ts'
import type { Transaction } from './ledger.ts'
import type { RateBook } from './rates.ts'
import {
  computeNetWorth,
  convertToCzk,
  type AccountSeries,
  type WorthMonth,
} from './reports.ts'
import {
  ACCOUNT_GROUP,
  type AccountGroup,
  type Day,
  type Month,
  type MonthStart,
} from './types.ts'

export type WorthGraph = {
  /** Oldest first; the ends of the period are always among them. */
  days: Day[]
  /** Net worth at the end of each day, in the currency shown. */
  total: number[]
  /** From the bottom of the stack up; on every day they add up to the total exactly. */
  accounts: {
    id: string
    /** In the currency shown; null before the account opened, or without a rate. */
    values: (number | null)[]
  }[]
  /** Accounts opened after the first day, with what they opened with: not a gain or a loss. */
  added: { day: Day; minor: number }[]
  /** The last known rate stands in for some day's own. */
  estimated: boolean
  /** An account has no rate at all on some day, so the total leaves it out. */
  missingRate: boolean
}

/** The stack from the bottom: what moves least first, so that it does not shake the rest. */
const STACK: AccountGroup[] = [
  'savings',
  'retirement',
  'everyday',
  'investments',
]

/** The longest period, in days, with a point for every day: three months. */
const DAILY = 92
/** And for every week: a year. */
const WEEKLY = 366

/** The days a graph has points on, counted back from the last one, and the first one itself. */
export function pointDays(from: Day, to: Day): Day[] {
  const length = daysBetween(from, to)
  const step = length <= DAILY ? 1 : length <= WEEKLY ? 7 : 14
  const back = Array.from({ length: Math.ceil(length / step) }, (_, i) =>
    addDays(to, -i * step),
  )
  return [from, ...back.reverse()]
}

/** The first day with an account net worth counts, or null without any. */
export function firstWorthDay(
  counted: AccountSeries[],
  today: Day,
): Day | null {
  return counted
    .filter(({ months }) => months.length > 0)
    .map(({ account }) => (account.openedOn < today ? account.openedOn : today))
    .reduce<Day | null>(
      (first, day) => (first === null || day < first ? day : first),
      null,
    )
}

/**
 * What each account opened with, a debt as a negative amount, on the day it starts to count: one
 * that opens later this month already counts today. Without a rate that day it is left out.
 */
function openings(
  counted: AccountSeries[],
  today: Day,
  book: RateBook,
  display: Display,
): { day: Day; minor: number }[] {
  return counted.flatMap(({ account, months }) => {
    // One that opens in a later month has no months yet.
    if (months.length === 0) return []
    const day = account.openedOn < today ? account.openedOn : today
    const { czk } = convertToCzk(
      book,
      account.openingBalanceMinor,
      account.currency,
      day,
    )
    return czk ? [{ day, minor: display.onDay(czk, day) }] : []
  })
}

/** Net worth at each month's end, or today, with what the accounts opened that month brought. */
export function worthByMonth(
  counted: AccountSeries[],
  months: Month[],
  { today, monthStart }: { today: Day; monthStart: MonthStart },
  book: RateBook,
  display: Display,
): (WorthMonth & { month: Month; estimated: boolean })[] {
  const opened = openings(counted, today, book, display)
  return computeNetWorth(counted, months).map((m) => ({
    month: m.month,
    total: display.inMonth(m.totalCzk, m.month),
    added: opened
      .filter(({ day }) => monthOf(day, monthStart) === m.month)
      .reduce((sum, { minor }) => sum + minor, 0),
    estimated: m.estimated || display.estimatedIn(m.month),
    missingRate: m.missingRate,
  }))
}

/**
 * The graph from one day to another, both kept between the first day with an account and today.
 * Each day is at its own rates, as net worth by month is, so today's is the total shown elsewhere.
 * `counted` have every month since their opening. Null without an account.
 */
export function worthGraph(
  counted: AccountSeries[],
  transactions: Transaction[],
  {
    from,
    to,
    today,
    monthStart,
  }: { from: Day; to: Day; today: Day; monthStart: MonthStart },
  book: RateBook,
  display: Display,
): WorthGraph | null {
  const first = firstWorthDay(counted, today)
  if (first === null) return null
  const within = (day: Day) => (day < first ? first : day > today ? today : day)
  const [start, end] = [from, to].map(within).sort()
  const days = pointDays(start, end)

  // An account that opens later has no months yet. Within a group, the list beside the graph reads
  // from the top down, in the user's own order.
  const accounts = STACK.flatMap((group) =>
    counted
      .filter(
        ({ account, months }) =>
          months.length > 0 && ACCOUNT_GROUP[account.type] === group,
      )
      .reverse(),
  ).map((one) => ({
    account: one.account,
    // One that opens later this month already counts today.
    opened: one.account.openedOn < today ? one.account.openedOn : today,
    on: balanceOn(one, transactions, today, monthStart),
  }))

  let estimated = days.some(display.estimatedOn)
  let missingRate = false
  const byDay = days.map((day) => {
    let czk = 0
    let shown = 0
    const values = accounts.map(({ account, opened, on }) => {
      if (day < opened) return null
      const converted = convertToCzk(book, on(day), account.currency, day)
      if (converted.czk === null) {
        missingRate = true
        return null
      }
      estimated ||= converted.estimated
      // The sum is rounded once, so an account is what it adds to it: the parts always fit.
      czk += converted.czk
      const before = shown
      shown = display.onDay(czk, day)
      return shown - before
    })
    return { total: shown, values }
  })

  return {
    days,
    total: byDay.map((d) => d.total),
    accounts: accounts.map(({ account }, i) => ({
      id: account.id,
      values: byDay.map((d) => d.values[i]),
    })),
    added: openings(counted, today, book, display).filter(
      ({ day }) => day > start && day <= end,
    ),
    estimated,
    missingRate,
  }
}

/** The periods with a name, in months back from today. */
export const WORTH_PERIODS = ['1', '3', '6', '12'] as const
export type WorthPeriod = (typeof WORTH_PERIODS)[number] | 'all'

/** Where each named period starts, and whether there is that much history. */
export function worthPeriods(
  first: Day,
  today: Day,
): Record<WorthPeriod, { from: Day; whole: boolean }> {
  const back = (count: number) => {
    const from = monthsBefore(today, count)
    return { from: from < first ? first : from, whole: from >= first }
  }
  return {
    1: back(1),
    3: back(3),
    6: back(6),
    12: back(12),
    all: { from: first, whole: true },
  }
}

// Sums over a list of entries that are already converted to CZK (ADR 0003): a day's total and the
// month in numbers on Transakce. Transfers between own accounts are neither spending nor income.
import { toSafeNumber } from './arithmetic.ts'
import { monthOf } from './calendar.ts'
import { IN_CZK, type Display } from './display.ts'
import type {
  Currency,
  Day,
  Month,
  MonthStart,
  TransactionKind,
} from './types.ts'

export type Entry = {
  kind: TransactionKind
  date: Day
  accountId: string
  amountMinor: number
  currency: Currency
  /** Null when no rate is known. */
  czk: number | null
  estimated: boolean
}

export type DayTotal = {
  /** Income less expenses in the currency shown; null when a rate is missing. */
  total: { minor: number; currency: Currency } | null
  /** The same in the day's own currency, when all its entries share one and it is another. */
  foreign: { minor: number; currency: Currency } | null
  /** Some of it was converted from another currency. */
  converted: boolean
  estimated: boolean
}

/** Each day's total, for all entries or one account's. A day of transfers only has none. */
export function dayTotals(
  entries: readonly Entry[],
  accountId?: string,
  display: Display = IN_CZK,
): Record<Day, DayTotal> {
  const days = new Map<
    Day,
    {
      czk: bigint | null
      own: bigint
      currencies: Set<Currency>
      estimated: boolean
    }
  >()
  for (const entry of entries) {
    if (entry.kind === 'transfer') continue
    if (accountId !== undefined && entry.accountId !== accountId) continue
    let day = days.get(entry.date)
    if (!day) {
      day = { czk: 0n, own: 0n, currencies: new Set(), estimated: false }
      days.set(entry.date, day)
    }
    const sign = entry.kind === 'income' ? 1n : -1n
    day.own += sign * BigInt(entry.amountMinor)
    day.currencies.add(entry.currency)
    day.estimated ||= entry.estimated
    day.czk =
      day.czk === null || entry.czk === null
        ? null
        : day.czk + sign * BigInt(entry.czk)
  }
  return Object.fromEntries(
    [...days].map(([date, { czk, own, currencies, estimated }]) => {
      const [currency] = currencies
      const shared = currencies.size === 1
      // Entries already in the currency shown are summed as they are, without any rate.
      const exact = shared && currency === display.currency
      return [
        date,
        {
          total: exact
            ? { minor: toSafeNumber(own), currency }
            : czk === null
              ? null
              : {
                  minor: display.onDay(toSafeNumber(czk), date),
                  currency: display.currency,
                },
          foreign:
            shared && !exact ? { minor: toSafeNumber(own), currency } : null,
          converted: !exact,
          estimated: !exact && (estimated || display.estimatedOn(date)),
        },
      ]
    }),
  )
}

/** How many entries Transactions shows at first, and how many more "Show older" adds (MON-142). */
export const LIST_STEP = 100

/**
 * The newest entries: at least that many, or all there are. It never splits a day, so a day's total
 * is always the whole of what the list shows for it. Takes them newest first.
 */
export function newestDays<T extends { date: Day }>(
  entries: readonly T[],
  atLeast: number,
): T[] {
  const last = entries.at(Math.max(atLeast, 1) - 1)
  if (atLeast >= entries.length || !last) return entries.slice()
  const end = entries.findIndex(
    (entry, index) => index >= atLeast && entry.date !== last.date,
  )
  return entries.slice(0, end === -1 ? entries.length : end)
}

/** Null without anything to add up, such as transfers only. */
export type Sum =
  | {
      minor: number
      currency: Currency
      converted: boolean
      estimated: boolean
    }
  | 'missingRate'
  | null

/** The days' totals together: exactly the sum of what the list shows. */
export function sumOfDays(totals: Record<Day, DayTotal>): Sum {
  let sum = 0n
  let currency: Currency | null = null
  let converted = false
  let estimated = false
  for (const day of Object.values(totals)) {
    if (day.total === null) return 'missingRate'
    sum += BigInt(day.total.minor)
    currency = day.total.currency
    converted ||= day.converted
    estimated ||= day.estimated
  }
  return (
    currency && { minor: toSafeNumber(sum), currency, converted, estimated }
  )
}

export type MonthInNumbers = {
  month: Month
  incomeCzk: number
  spentCzk: number
  /** Income less spending; negative when more was spent. */
  savedCzk: number
  /** Every entry of the month, transfers too. */
  entries: number
  estimated: boolean
  missingRate: boolean
}

export function monthInNumbers(
  entries: readonly Entry[],
  month: Month,
  monthStart: MonthStart,
): MonthInNumbers {
  let income = 0n
  let spent = 0n
  let count = 0
  let estimated = false
  let missingRate = false
  for (const entry of entries) {
    if (monthOf(entry.date, monthStart) !== month) continue
    count += 1
    if (entry.kind === 'transfer') continue
    if (entry.czk === null) {
      missingRate = true
      continue
    }
    estimated ||= entry.estimated
    if (entry.kind === 'income') income += BigInt(entry.czk)
    else spent += BigInt(entry.czk)
  }
  return {
    month,
    incomeCzk: toSafeNumber(income),
    spentCzk: toSafeNumber(spent),
    savedCzk: toSafeNumber(income - spent),
    entries: count,
    estimated,
    missingRate,
  }
}

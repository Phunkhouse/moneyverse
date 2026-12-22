// Showing totals in the currency the user chose (R-23, ADR 0011). Sums are always made in CZK
// (ADR 0003) and converted once, at the end: a month's figure at the rate of its last day, or
// today's while it runs, and a day's at that day's own.
import { fromCzk } from './arithmetic.ts'
import { lastDayOf } from './calendar.ts'
import type { RateBook } from './rates.ts'
import {
  BASE_CURRENCY,
  type Currency,
  type Day,
  type Month,
  type MonthStart,
} from './types.ts'

export type Display = {
  /** What the amounts are really in: CZK while the chosen currency has no rate at all. */
  currency: Currency
  onDay(czkMinor: number, day: Day): number
  inMonth(czkMinor: number, month: Month): number
  /** The last known rate stands in for the day's own (AC-15). */
  estimatedOn(day: Day): boolean
  estimatedIn(month: Month): boolean
}

export const IN_CZK: Display = {
  currency: BASE_CURRENCY,
  onDay: (czkMinor) => czkMinor,
  inMonth: (czkMinor) => czkMinor,
  estimatedOn: () => false,
  estimatedIn: () => false,
}

export function displayIn(
  chosen: Currency,
  book: RateBook,
  today: Day,
  monthStart: MonthStart,
): Display {
  if (chosen === BASE_CURRENCY || !book.lookup(chosen, today)) return IN_CZK
  const rateOn = (day: Day) => book.lookup(chosen, day)!
  const onDay = (czkMinor: number, day: Day) => fromCzk(czkMinor, rateOn(day))
  const estimatedOn = (day: Day) => rateOn(day).estimated
  const closing = (month: Month) => {
    const last = lastDayOf(month, monthStart)
    return last < today ? last : today
  }
  return {
    currency: chosen,
    onDay,
    inMonth: (czkMinor, month) => onDay(czkMinor, closing(month)),
    estimatedOn,
    estimatedIn: (month) => estimatedOn(closing(month)),
  }
}

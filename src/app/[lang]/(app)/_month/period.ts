import { firstDayOf, lastDayOf } from '@/server/money/calendar.ts'
import {
  CALENDAR_MONTH,
  type Month,
  type MonthStart,
} from '@/server/money/types.ts'
import type { Formats, IsoDate } from '@/ui/format.ts'

/** A month's days, "8. listopadu – 7. prosince"; null for a calendar month, whose name says it. */
export function periodOf(
  formatPeriod: Formats['formatPeriod'],
  month: Month,
  start: MonthStart,
): string | null {
  return start === CALENDAR_MONTH
    ? null
    : formatPeriod(
        firstDayOf(month, start) as IsoDate,
        lastDayOf(month, start) as IsoDate,
      )
}

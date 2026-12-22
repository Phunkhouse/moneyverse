import { firstDayOf, lastDayOf } from '@/server/money/calendar.ts'
import {
  CALENDAR_MONTH,
  type Month,
  type MonthStart,
} from '@/server/money/types.ts'
import { formatPeriod, type IsoDate } from '@/ui/format.ts'

/** A month's days, "8. listopadu – 7. prosince"; null for a calendar month, whose name says it. */
export function periodOf(month: Month, start: MonthStart): string | null {
  return start === CALENDAR_MONTH
    ? null
    : formatPeriod(
        firstDayOf(month, start) as IsoDate,
        lastDayOf(month, start) as IsoDate,
      )
}

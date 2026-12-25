import {
  CALENDAR_MONTH,
  LAST_DAY,
  type MonthStart,
} from '@/server/money/types.ts'
import type { Messages } from '@/ui/messages/index.ts'

/** "Calendar month", "From the 8th" or "From the last day". */
export const monthStartName = (t: Messages, start: MonthStart) =>
  start === CALENDAR_MONTH
    ? t.month.calendar
    : start === LAST_DAY
      ? t.month.fromLast
      : t.month.from(start)

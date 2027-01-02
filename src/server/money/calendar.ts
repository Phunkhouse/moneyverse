import {
  EARLIEST_DAY,
  LAST_DAY,
  LATEST_DAY,
  MoneyError,
  type Day,
  type Month,
  type MonthStart,
} from './types.ts'

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/
const MONTH = /^(\d{4})-(\d{2})$/

/** A real calendar day within the range the app accepts. */
export function isDay(value: unknown): value is Day {
  if (typeof value !== 'string') return false
  const m = DAY.exec(value)
  if (!m || value < EARLIEST_DAY || value > LATEST_DAY) return false
  const date = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]))
  return date.toISOString().slice(0, 10) === value
}

export function isMonth(value: unknown): value is Month {
  if (typeof value !== 'string') return false
  const m = MONTH.exec(value)
  return !!m && +m[2] >= 1 && +m[2] <= 12
}

export function assertDay(value: unknown, field: string): Day {
  if (!isDay(value))
    throw new MoneyError('INVALID', `${field} must be a YYYY-MM-DD day`)
  return value
}

export function assertMonth(value: unknown, field: string): Month {
  if (!isMonth(value))
    throw new MoneyError('INVALID', `${field} must be a YYYY-MM month`)
  return value
}

export function isMonthStart(value: unknown): value is MonthStart {
  return (
    Number.isInteger(value) &&
    (value === LAST_DAY || ((value as number) >= 1 && (value as number) <= 28))
  )
}

export function assertMonthStart(value: unknown, field: string): MonthStart {
  if (!isMonthStart(value))
    throw new MoneyError(
      'INVALID',
      `${field} must be a day from 1 to 28, or ${LAST_DAY} for the last day`,
    )
  return value
}

// A user's month keeps a calendar name, `YYYY-MM`, and may start on another day (ADR 0008). It is
// named after the calendar month most of its days are in. That is decided by the start day alone,
// so every name is used exactly once a year: counted per month, a start on the 16th would have no
// February.
const FIRST_LATE_START = 17

/** Whether the month starts in the calendar month before the one it is named after. */
const startsEarlier = (start: MonthStart) => start >= FIRST_LATE_START

function lastCalendarDay(month: Month): Day {
  const [y, m] = month.split('-').map(Number)
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return `${month}-${String(last).padStart(2, '0')}`
}

/** The start day within a calendar month; LAST_DAY is its last one, whatever its length. */
function startIn(month: Month, start: MonthStart): Day {
  return start === LAST_DAY
    ? lastCalendarDay(month)
    : `${month}-${String(start).padStart(2, '0')}`
}

/** The user's month a day belongs to. */
export function monthOf(day: Day, start: MonthStart): Month {
  const calendar = day.slice(0, 7)
  const begun = day >= startIn(calendar, start)
  if (startsEarlier(start)) return begun ? addMonths(calendar, 1) : calendar
  return begun ? calendar : addMonths(calendar, -1)
}

export function firstDayOf(month: Month, start: MonthStart): Day {
  return startIn(startsEarlier(start) ? addMonths(month, -1) : month, start)
}

export function lastDayOf(month: Month, start: MonthStart): Day {
  return addDays(firstDayOf(addMonths(month, 1), start), -1)
}

export function addMonths(month: Month, count: number): Month {
  const [y, m] = month.split('-').map(Number)
  const total = y * 12 + (m - 1) + count
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`
}

export function addDays(day: Day, count: number): Day {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + count)).toISOString().slice(0, 10)
}

/** The same day `count` calendar months earlier, or that month's last day when it is shorter. */
export function monthsBefore(day: Day, count: number): Day {
  const month = addMonths(day.slice(0, 7), -count)
  const same = `${month}-${day.slice(8)}`
  const last = lastCalendarDay(month)
  return same < last ? same : last
}

/** The same day `count` calendar months later, or that month's last day when it is shorter. */
export const monthsAfter = (day: Day, count: number): Day =>
  monthsBefore(day, -count)

/** How many days `to` is after `from`. */
export function daysBetween(from: Day, to: Day): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000)
}

/** Months from `from` to `to`, both included. */
export function monthsBetween(from: Month, to: Month): Month[] {
  const months: Month[] = []
  for (let month = from; month <= to; month = addMonths(month, 1))
    months.push(month)
  return months
}

/** A time of day such as `08:30`, from `00:00` to `23:59`. */
export function isTime(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
}

/** The time of day in Czech time, such as `08:30`; texts like it compare in order. */
export function timeInPrague(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Prague',
    hour: '2-digit',
    minute: '2-digit',
  }).format(now)
}

/** The day and the time from one reading of the clock, so that midnight cannot fall between them. */
export function nowInPrague(now: Date = new Date()): {
  today: Day
  time: string
} {
  return { today: todayInPrague(now), time: timeInPrague(now) }
}

/** Today in Czech time, the app's calendar (R-25). */
export function todayInPrague(now: Date = new Date()): Day {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Prague',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

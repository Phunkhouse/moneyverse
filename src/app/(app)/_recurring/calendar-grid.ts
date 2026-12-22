import { addDays } from '@/server/money/calendar.ts'
import type { Day, Month } from '@/server/money/types.ts'

/** A calendar month as a grid from Monday: the empty places before the 1st, then its days. */
export function calendarGrid(month: Month): { lead: number; days: Day[] } {
  const first = `${month}-01`
  const days: Day[] = []
  for (let day = first; day.startsWith(month); day = addDays(day, 1))
    days.push(day)
  return { lead: (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7, days }
}

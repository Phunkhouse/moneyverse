// When an investment's next value is due (R-9). Pure. Counted from the last value entered, or from
// the opening one, so a missed value stays due until it is entered (owner, 2026-12-22).
import { addMonths } from './calendar.ts'
import type { Month, ValueReminder } from './types.ts'

const EVERY_MONTHS: Record<ValueReminder, number | null> = {
  monthly: 1,
  quarterly: 3,
  half_yearly: 6,
  yearly: 12,
  never: null,
}

/** The next month whose value is due after `last`; null without a reminder. */
export function nextValueMonth(
  reminder: ValueReminder,
  last: Month,
): Month | null {
  const every = EVERY_MONTHS[reminder]
  return every === null ? null : addMonths(last, every)
}

/**
 * Whether a value for `month` is due. Monthly means every month without its own value, also when a
 * later one has been entered.
 */
export function valueDue(
  reminder: ValueReminder,
  {
    month,
    entered,
    openedIn,
  }: { month: Month; entered: readonly Month[]; openedIn: Month },
): boolean {
  if (entered.includes(month)) return false
  if (reminder === 'monthly') return true
  const next = nextValueMonth(reminder, lastValueMonth(entered, openedIn))
  return next !== null && next <= month
}

/** The month of the latest value entered, or the one the account opened in with its opening value. */
export const lastValueMonth = (
  entered: readonly Month[],
  openedIn: Month,
): Month => entered.reduce((last, m) => (m > last ? m : last), openedIn)

/** Whether the reminder for `month` was closed. Closing lasts until a later month's is due. */
export const reminderClosed = (closedFor: Month | null, month: Month) =>
  closedFor !== null && month <= closedFor

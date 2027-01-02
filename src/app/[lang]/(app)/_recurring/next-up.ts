import type { RecurringOccurrence, RecurringPayment } from '@/app/_lib/money.ts'

/** Přehled's few: everything that waits for a confirmation first, then what comes next. */
export function nextUp<T extends Pick<RecurringOccurrence, 'state'>>(
  occurrences: T[],
  count = 4,
): T[] {
  return [
    ...occurrences.filter((o) => o.state === 'due'),
    ...occurrences.filter((o) => o.state === 'planned'),
  ].slice(0, count)
}

/** When a payment is confirmed by itself unless another time is chosen. */
export const NOON = '12:00'

/** Whether only a tap confirms it: its day has come, and it will not be confirmed by itself. */
export const waits = (
  of: Pick<RecurringOccurrence, 'state' | 'automaticAt'>,
): boolean => of.state === 'due' && of.automaticAt === null

/** What monthly transfers bring to each account, in its own currency. */
export function monthlyArrivals(
  payments: Pick<
    RecurringPayment,
    'toAccountId' | 'toAmountMinor' | 'everyMonths'
  >[],
): Map<string, number> {
  const sums = new Map<string, number>()
  for (const { toAccountId, toAmountMinor, everyMonths } of payments) {
    if (toAccountId === null || toAmountMinor === null || everyMonths !== 1)
      continue
    sums.set(toAccountId, (sums.get(toAccountId) ?? 0) + toAmountMinor)
  }
  return sums
}

/** A day's year where its month and number alone would mislead: a year or more from today. */
export function farYear(day: string, today: string): string | null {
  const month = (of: string) =>
    Number(of.slice(0, 4)) * 12 + Number(of.slice(5, 7))
  return Math.abs(month(day) - month(today)) >= 12 ? day.slice(0, 4) : null
}

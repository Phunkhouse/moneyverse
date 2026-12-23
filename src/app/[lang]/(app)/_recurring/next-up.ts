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

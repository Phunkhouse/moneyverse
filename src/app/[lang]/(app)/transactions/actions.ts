'use server'

import { actionWords } from '@/app/_lib/action-words.ts'
import { displayOf, transactionItems } from '@/app/_lib/money.ts'
import { requireUser } from '@/app/_lib/session.ts'
import {
  dayTotals,
  sumOfDays,
  type DayTotal,
  type Sum,
} from '@/server/money/entries.ts'
import { transactionSearch } from './search.ts'

export type FoundTotals = { totals: Record<string, DayTotal>; sum: Sum }

/**
 * What the found entries add up to, by day and together. An action rather than a page address, so
 * what one looks for stays out of the server logs and the browser's history.
 */
export async function searchTotalsAction(
  query: string,
  accountId: string | null,
): Promise<FoundTotals> {
  const user = await requireUser()
  const { t } = await actionWords()
  const account = accountId === null ? undefined : String(accountId)
  const [items, display] = await Promise.all([
    transactionItems(user.id, { accountId: account }),
    displayOf(user.id),
  ])
  const totals = dayTotals(
    items.filter(transactionSearch(t, String(query))),
    account,
    display,
  )
  return { totals, sum: sumOfDays(totals) }
}

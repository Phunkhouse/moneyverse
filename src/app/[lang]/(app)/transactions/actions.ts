'use server'

import { actionWords } from '@/app/_lib/action-words.ts'
import {
  displayOf,
  listPart,
  transactionItems,
  type ListPart,
} from '@/app/_lib/money.ts'
import { requireUser } from '@/app/_lib/session.ts'
import {
  dayTotals,
  LIST_STEP,
  sumOfDays,
  type Sum,
} from '@/server/money/entries.ts'
import { transactionSearch } from './search.ts'

/** A part of what was found, and the sum of all of it. */
export type Found = ListPart & { sum: Sum }

/**
 * The newest of all entries a search and an account find, with what all of them add up to. An empty
 * query finds every entry. An action rather than a page address, so what one looks for stays out of
 * the server logs and the browser's history.
 */
export async function findTransactionsAction(
  query: string,
  accountId: string | null,
  atLeast: number,
): Promise<Found> {
  const user = await requireUser()
  const { t } = await actionWords()
  const account = accountId === null ? undefined : String(accountId)
  const [items, display] = await Promise.all([
    transactionItems(user.id, { accountId: account }),
    displayOf(user.id),
  ])
  const found = items.filter(transactionSearch(t, String(query)))
  const asked = Number.isSafeInteger(atLeast) ? atLeast : LIST_STEP
  return {
    ...listPart(found, Math.max(asked, LIST_STEP), account, display),
    sum: sumOfDays(dayTotals(found, account, display)),
  }
}

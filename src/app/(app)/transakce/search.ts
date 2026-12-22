import type { TransactionItem } from '@/app/_lib/money.ts'
import { searchFor } from '@/server/money/search.ts'
import { cs } from '@/ui/messages.ts'

/** Looks in what a row says: the name, the category (or "Převod") and the note. */
export function transactionSearch(query: string) {
  const found = searchFor(query)
  return (item: TransactionItem) =>
    found([
      item.what,
      item.kind === 'transfer' ? cs.transactions.transfer : item.categoryName,
      item.note,
    ])
}

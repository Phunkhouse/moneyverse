import type { TransactionItem } from '@/app/_lib/money.ts'
import { searchFor } from '@/server/money/search.ts'
import type { Messages } from '@/ui/messages/index.ts'

/** Looks in what a row says: the name, the category (or "Převod") and the note. */
export function transactionSearch(t: Messages, query: string) {
  const found = searchFor(query)
  return (item: TransactionItem) =>
    found([
      item.what,
      item.kind === 'transfer' ? t.transactions.transfer : item.categoryName,
      item.note,
    ])
}

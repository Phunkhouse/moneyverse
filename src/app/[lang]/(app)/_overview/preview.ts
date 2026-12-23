import type { Formats } from '@/ui/format.ts'
import { ACCOUNT_GROUP, type AccountType } from '@/server/money/types.ts'
import { DISPLAY_GROUPS } from '../accounts/view.ts'

type Item = {
  account: { name: string; type: AccountType }
  balance: { czk: number | null }
}

/**
 * The accounts Přehled shows, at most `count`: the largest of each group first, so none goes
 * missing, then the next largest. A debt counts by its size. In the order Účty has the groups.
 */
export function previewAccounts<T extends Item>(
  compareNames: Formats['compareNames'],
  items: T[],
  count = 6,
): T[] {
  const size = (item: T) => Math.abs(item.balance.czk ?? 0)
  const bySize = (a: T, b: T) =>
    size(b) - size(a) || compareNames(a.account.name, b.account.name)
  const groups = DISPLAY_GROUPS.map((group) =>
    items
      .filter((i) => ACCOUNT_GROUP[i.account.type] === group.key)
      .sort(bySize),
  )
  const chosen = new Set(
    [
      ...groups.flatMap((group) => group.slice(0, 1)),
      ...groups.flatMap((group) => group.slice(1)).sort(bySize),
    ].slice(0, count),
  )
  return groups.flat().filter((item) => chosen.has(item))
}

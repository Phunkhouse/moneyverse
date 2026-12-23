import type { Formats } from '@/ui/format.ts'
import { ACCOUNT_GROUP, type AccountType } from '@/server/money/types.ts'
import { DISPLAY_GROUPS } from '../accounts/view.ts'

type Item = {
  account: { id: string; name: string; type: AccountType }
  balance: { czk: number | null }
}

/**
 * The accounts Přehled shows, at most `count`: the most used ones first, whatever their type, then
 * the largest (owner, 2026-12-23, MON-76). A debt counts by its size. `uses` has the number of
 * recent transactions by account id. Listed in the order Účty has the groups, the largest first.
 */
export function previewAccounts<T extends Item>(
  compareNames: Formats['compareNames'],
  items: T[],
  uses: ReadonlyMap<string, number>,
  count = 6,
): T[] {
  const size = (item: T) => Math.abs(item.balance.czk ?? 0)
  const bySize = (a: T, b: T) =>
    size(b) - size(a) || compareNames(a.account.name, b.account.name)
  const used = (item: T) => uses.get(item.account.id) ?? 0
  const chosen = items
    .toSorted((a, b) => used(b) - used(a) || bySize(a, b))
    .slice(0, count)
    .sort(bySize)
  return DISPLAY_GROUPS.flatMap((group) =>
    chosen.filter((i) => ACCOUNT_GROUP[i.account.type] === group.key),
  )
}

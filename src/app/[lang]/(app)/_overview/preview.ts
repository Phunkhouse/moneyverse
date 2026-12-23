import type { Formats } from '@/ui/format.ts'
import { byGroup, inOverviewOrder } from '@/server/money/account-order.ts'
import type { AccountType } from '@/server/money/types.ts'

type Item = {
  account: {
    id: string
    name: string
    type: AccountType
    overviewPosition: number | null
  }
  balance: { czk: number | null }
}

/** The most accounts Přehled shows. */
export const PREVIEW_COUNT = 6

/**
 * The accounts Přehled shows, at most `count`, and the rest. `items` come in Účty's order.
 *
 * In the user's own order once they set one (MON-72). Until then the most used ones first, whatever
 * their type, then the largest (owner, 2026-12-23, MON-76), listed in the order Účty has the
 * groups, the largest first. A debt counts by its size. `uses` has the number of recent
 * transactions by account id.
 */
export function previewAccounts<T extends Item>(
  compareNames: Formats['compareNames'],
  items: T[],
  uses: ReadonlyMap<string, number>,
  count = PREVIEW_COUNT,
): { shown: T[]; rest: T[]; arranged: boolean } {
  const grouped = byGroup(items, (i) => i.account.type)
  if (items.some((i) => i.account.overviewPosition !== null)) {
    const all = inOverviewOrder(grouped, (i) => i.account.overviewPosition)
    return {
      shown: all.slice(0, count),
      rest: all.slice(count),
      arranged: true,
    }
  }
  const size = (item: T) => Math.abs(item.balance.czk ?? 0)
  const bySize = (a: T, b: T) =>
    size(b) - size(a) || compareNames(a.account.name, b.account.name)
  const used = (item: T) => uses.get(item.account.id) ?? 0
  const chosen = items
    .toSorted((a, b) => used(b) - used(a) || bySize(a, b))
    .slice(0, count)
    .sort(bySize)
  return {
    shown: byGroup(chosen, (i) => i.account.type),
    rest: grouped.filter((i) => !chosen.includes(i)),
    arranged: false,
  }
}

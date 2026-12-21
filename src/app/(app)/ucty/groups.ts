import type { AccountType, Month } from '@/server/money/types.ts'
import { DISPLAY_GROUPS } from './view.ts'

type Item = {
  account: { type: AccountType; archived: boolean }
  balance: { czk: number | null }
  months: { month: Month; minor: number; czk: number | null }[]
}

/**
 * The account groups of Účty, in CZK. A group's list, total and trend cover its active accounts;
 * its share is of all assets, archived accounts included, so the shares add up to the whole.
 */
export function accountGroups<T extends Item>(items: T[]) {
  const assetsOf = (list: T[]) =>
    list.reduce((sum, i) => sum + Math.max(i.balance.czk ?? 0, 0), 0)
  const assets = assetsOf(items)
  return DISPLAY_GROUPS.map(({ key, tint, types }) => {
    const all = items.filter((i) =>
      (types as readonly AccountType[]).includes(i.account.type),
    )
    const active = all.filter((i) => !i.account.archived)
    return {
      key,
      tint,
      items: active,
      total: active.reduce((sum, i) => sum + (i.balance.czk ?? 0), 0),
      share: assets > 0 ? assetsOf(all) / assets : 0,
      trend: trendOf(active),
    }
  })
}

/** Month-end totals, oldest first, from the first month every foreign balance has a rate. */
function trendOf(items: Item[]): number[] {
  const months = [
    ...new Set(items.flatMap((i) => i.months.map((m) => m.month))),
  ].sort()
  let trend: number[] = []
  for (const month of months) {
    const entries = items.flatMap((i) =>
      i.months.filter((m) => m.month === month),
    )
    // Leaving one account out would draw a jump that never happened.
    if (entries.some((e) => e.czk === null && e.minor !== 0)) trend = []
    else trend.push(entries.reduce((sum, e) => sum + (e.czk ?? 0), 0))
  }
  return trend
}

import type { DayBalance } from '@/server/money/by-day.ts'
import {
  ACCOUNT_GROUP,
  type AccountType,
  type Month,
} from '@/server/money/types.ts'
import { DISPLAY_GROUPS } from './view.ts'

type Item = {
  account: { type: AccountType; archived: boolean }
  balance: { czk: number | null }
  months: { month: Month; minor: number; czk: number | null }[]
}

type MonthTotal = { month: Month; minor: number }

/** Without a month, the current one. */
type Show = (czkMinor: number, month?: Month) => number

/**
 * The account groups of Účty, summed in CZK and shown through `show`, which converts a past month
 * at its own rate. `items` are the accounts net worth counts, so totals, trends and shares add up
 * to it; an archived one is counted but not listed.
 */
export function accountGroups<T extends Item>(
  items: T[],
  show: Show = (czkMinor) => czkMinor,
) {
  const assetsOf = (list: T[]) =>
    list.reduce((sum, i) => sum + Math.max(i.balance.czk ?? 0, 0), 0)
  const assets = assetsOf(items)
  return DISPLAY_GROUPS.map(({ key, tint }) => {
    const all = items.filter((i) => ACCOUNT_GROUP[i.account.type] === key)
    const active = all.filter((i) => !i.account.archived)
    return {
      key,
      tint,
      items: active,
      archived: all.length - active.length,
      total: show(all.reduce((sum, i) => sum + (i.balance.czk ?? 0), 0)),
      share: assets > 0 ? assetsOf(all) / assets : 0,
      trend: trendOf(all, show),
    }
  })
}

/** Month-end totals, oldest first, from the first month every foreign balance has a rate. */
function trendOf(items: Item[], show: Show): MonthTotal[] {
  const months = [
    ...new Set(items.flatMap((i) => i.months.map((m) => m.month))),
  ].sort()
  let trend: MonthTotal[] = []
  for (const month of months) {
    const entries = items.flatMap((i) =>
      i.months.filter((m) => m.month === month),
    )
    // Leaving one account out would draw a jump that never happened.
    if (entries.some((e) => e.czk === null && e.minor !== 0)) trend = []
    else
      trend.push({
        month,
        minor: show(
          entries.reduce((sum, e) => sum + (e.czk ?? 0), 0),
          month,
        ),
      })
  }
  return trend
}

/** Months for the line that also draws days: each stands on its first day, with its change. */
export const monthsAsDays = (trend: MonthTotal[]): DayBalance[] =>
  trend.map(({ month, minor }, i) => ({
    day: `${month}-01`,
    minor,
    change: i === 0 ? null : minor - trend[i - 1].minor,
  }))

import { monthOf } from '@/server/money/calendar.ts'
import type { Day } from '@/server/money/types.ts'

type Item = {
  account: { openedOn: Day }
  balance: { minor: number; czk: number | null; estimated: boolean }
}

/** The Účty summary in CZK. Net worth counts archived accounts too, as the reports do (ADR 0005). */
export function accountTotals(items: Item[], today: Day) {
  let assets = 0
  let debts = 0
  let estimated = false
  let missingRate = false
  for (const { account, balance } of items) {
    estimated ||= balance.estimated
    if (balance.czk === null) {
      // An account that opens in a later month has no value yet either; no rate is missing there.
      const opened = monthOf(account.openedOn) <= monthOf(today)
      missingRate ||= opened && balance.minor !== 0
    } else if (balance.czk >= 0) assets += balance.czk
    else debts += balance.czk
  }
  return { assets, debts, estimated, missingRate }
}

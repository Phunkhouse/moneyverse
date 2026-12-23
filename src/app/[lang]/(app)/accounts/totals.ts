import type { Day } from '@/server/money/types.ts'

type Item = {
  account: { openedOn: Day }
  balance: { minor: number; czk: number | null; estimated: boolean }
}

/**
 * The Účty summary, summed in CZK and shown through `show`. `items` are the accounts
 * net worth counts (MON-68). `monthEnd` is the current month's last day.
 */
export function accountTotals(
  items: Item[],
  monthEnd: Day,
  show = (czkMinor: number) => czkMinor,
) {
  let assets = 0
  let debts = 0
  let estimated = false
  let missingRate = false
  for (const { account, balance } of items) {
    estimated ||= balance.estimated
    if (balance.czk === null) {
      // An account that opens in a later month has no value yet either; no rate is missing there.
      const opened = account.openedOn <= monthEnd
      missingRate ||= opened && balance.minor !== 0
    } else if (balance.czk >= 0) assets += balance.czk
    else debts += balance.czk
  }
  return {
    netWorth: show(assets + debts),
    assets: show(assets),
    debts: show(debts),
    estimated,
    missingRate,
  }
}

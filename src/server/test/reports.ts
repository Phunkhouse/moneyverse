// Reports straight from the database, for tests. The app loads its lists once per request and calls
// the compute functions itself (src/app/_lib/money.ts).
import type { Db } from '../db/client.ts'
import { monthOf, monthsBetween } from '../money/calendar.ts'
import {
  listAccounts,
  listMonthValues,
  listTransactions,
} from '../money/ledger.ts'
import { loadRateBook } from '../money/rates.ts'
import {
  computeMonthEndBalances,
  computeNetWorth,
  computeSpending,
} from '../money/reports.ts'

type Range = Parameters<typeof computeMonthEndBalances>[4]

export async function monthEndBalances(db: Db, userId: string, range: Range) {
  const [accounts, transactions, values, book] = await Promise.all([
    listAccounts(db, userId),
    listTransactions(db, userId),
    listMonthValues(db, userId),
    loadRateBook(db),
  ])
  return computeMonthEndBalances(accounts, transactions, values, book, range)
}

/**
 * Net worth of every account, archived ones too. A screen passes its accounts through
 * `countedAccounts` first (MON-68).
 */
export async function netWorthByMonth(db: Db, userId: string, range: Range) {
  const series = await monthEndBalances(db, userId, range)
  const current = monthOf(range.today, range.monthStart)
  const lastMonth = range.to < current ? range.to : current
  return computeNetWorth(
    series,
    range.from <= lastMonth ? monthsBetween(range.from, lastMonth) : [],
  )
}

export async function spendingByCategory(
  db: Db,
  userId: string,
  options: Parameters<typeof computeSpending>[3],
) {
  const [accounts, transactions, book] = await Promise.all([
    listAccounts(db, userId),
    listTransactions(db, userId),
    loadRateBook(db),
  ])
  return computeSpending(accounts, transactions, book, options)
}

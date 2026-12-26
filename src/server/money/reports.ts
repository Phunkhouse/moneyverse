// Reading the ledger: month-end balances (AC-8), net worth (AC-5, R-10) and spending by category
// (AC-9), all converted to CZK on the server at the rate of the day (ADR 0003, AC-15). Volumes
// are small (about 1,500 rows a year), so rows are loaded once and summed in memory.
import type { Db } from '../db/client.ts'
import { toCzk, divideRounded, toSafeNumber } from './arithmetic.ts'
import { addMonths, lastDayOf, monthOf, monthsBetween } from './calendar.ts'
import {
  listAccounts,
  listMonthValues,
  listTransactions,
  type ListedAccount,
  type MonthValue,
  type Transaction,
} from './ledger.ts'
import { loadRateBook, type RateBook } from './rates.ts'
import {
  ACCOUNT_GROUP,
  VALUE_TRACKED,
  type AccountGroup,
  type Currency,
  type Day,
  type Month,
  type MonthStart,
} from './types.ts'

/** A converted amount, with how sure the conversion is. */
export type Converted = {
  /** CZK minor units, or null when no rate is known for the currency. */
  czk: number | null
  /** The last known rate was used because the day's own was missing (AC-15). */
  estimated: boolean
}

export function convertToCzk(
  book: RateBook,
  minor: number,
  currency: Currency,
  day: Day,
): Converted {
  const rate = book.lookup(currency, day)
  if (!rate) return { czk: null, estimated: false }
  return { czk: toCzk(minor, rate), estimated: rate.estimated }
}

/** How a transaction changes one account's balance, in that account's currency. */
export function flowFor(tx: Transaction, accountId: string): number {
  if (tx.kind === 'expense')
    return tx.accountId === accountId ? -tx.amountMinor : 0
  if (tx.kind === 'income')
    return tx.accountId === accountId ? tx.amountMinor : 0
  if (tx.accountId === accountId) return -tx.amountMinor
  if (tx.toAccountId === accountId) return tx.toAmountMinor ?? 0
  return 0
}

export type AccountMonth = Converted & {
  month: Month
  /** The balance at the month's end (or today, for the current month), in the account's currency. */
  minor: number
  /** A value-tracked account without a value for this month: the last value carried forward. */
  carried: boolean
  /** The month a carried value was entered for (or the account opened in); null when not carried. */
  carriedFrom: Month | null
}

export type AccountSeries = { account: ListedAccount; months: AccountMonth[] }

type Range = { from: Month; to: Month; today: Day; monthStart: MonthStart }

/** The day a month's balance is taken: its last day, or today for the current month. */
function balanceDay(month: Month, today: Day, monthStart: MonthStart): Day {
  const last = lastDayOf(month, monthStart)
  return last < today ? last : today
}

export function computeMonthEndBalances(
  accounts: ListedAccount[],
  transactions: Transaction[],
  values: MonthValue[],
  book: RateBook,
  { from, to, today, monthStart }: Range,
): AccountSeries[] {
  const current = monthOf(today, monthStart)
  const lastMonth = to < current ? to : current
  const months = from <= lastMonth ? monthsBetween(from, lastMonth) : []
  return accounts.map((account) => {
    const opened = monthOf(account.openedOn, monthStart)
    const flows = transactions
      .map((tx) => ({ date: tx.date, amount: flowFor(tx, account.id) }))
      .filter((f) => f.amount !== 0)
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    const accountValues = values
      .filter((v) => v.accountId === account.id)
      .sort((a, b) => (a.month < b.month ? -1 : 1))
    const series: AccountMonth[] = []
    let balance = account.openingBalanceMinor
    let next = 0
    for (const month of months) {
      const day = balanceDay(month, today, monthStart)
      while (next < flows.length && flows[next].date <= day)
        balance += flows[next++].amount
      if (month < opened) continue
      let minor = balance
      let carriedFrom: Month | null = null
      if (VALUE_TRACKED.has(account.type)) {
        // Value-tracked: the month's value, else the last one carried, else the opening value.
        const latest = accountValues.filter((v) => v.month <= month).at(-1)
        minor = latest ? latest.valueMinor : account.openingBalanceMinor
        const from = latest ? latest.month : opened
        if (from !== month) carriedFrom = from
      }
      series.push({
        month,
        minor,
        carried: carriedFrom !== null,
        carriedFrom,
        ...convertToCzk(book, minor, account.currency, day),
      })
    }
    return { account, months: series }
  })
}

/** From this change on (tenths of a percent), the start was too small for a percentage to say much. */
const MAX_CHANGE = 10_000n

export type YearChange = {
  /** In minor units of the account's own currency. */
  minor: number
  /** In tenths of a percent, rounded half away from zero. */
  tenths: number
}

/**
 * How much an account's balance changed this year (R-28). It compares today with the end of last
 * year, or with the opening balance of an account opened this year, in the account's own currency,
 * so exchange rates never move it. The year is the user's own: its January to its December (ADR 0008). Money added or taken out counts as change. Null when a
 * percentage would mislead: no money at the start, a debt at either end, or tenfold growth and more.
 */
export function changeThisYear(
  { account, months }: AccountSeries,
  today: Day,
  monthStart: MonthStart,
): YearChange | null {
  const current = monthOf(today, monthStart)
  const year = current.slice(0, 4)
  const now = months.find((m) => m.month === current)
  const start =
    monthOf(account.openedOn, monthStart).slice(0, 4) === year
      ? account.openingBalanceMinor
      : months.find((m) => m.month === `${Number(year) - 1}-12`)?.minor
  if (!now || start === undefined || start <= 0 || now.minor < 0) return null
  const minor = now.minor - start
  const tenths = divideRounded(BigInt(minor) * 1000n, BigInt(start))
  return tenths < MAX_CHANGE ? { minor, tenths: toSafeNumber(tenths) } : null
}

export async function monthEndBalances(db: Db, userId: string, range: Range) {
  const [accounts, transactions, values, book] = await Promise.all([
    listAccounts(db, userId),
    listTransactions(db, userId),
    listMonthValues(db, userId),
    loadRateBook(db),
  ])
  return computeMonthEndBalances(accounts, transactions, values, book, range)
}

/** The accounts net worth counts: archived ones only when the user includes them (MON-68). */
export function countedAccounts<T extends { account: { archived: boolean } }>(
  items: T[],
  includeArchived: boolean,
): T[] {
  return includeArchived ? items : items.filter((i) => !i.account.archived)
}

export type NetWorthMonth = {
  month: Month
  /** Sum of every account in CZK minor units; accounts without a known rate are left out. */
  totalCzk: number
  /** What is owned, by group; with `debtCzk` it adds up to the total. */
  assets: Record<AccountGroup, number>
  /** Every balance below zero, such as a card's debt or an overdraft: zero or negative. */
  debtCzk: number
  carried: boolean
  estimated: boolean
  /** Some account could not be converted at all; the total is incomplete. */
  missingRate: boolean
}

export function computeNetWorth(
  series: AccountSeries[],
  months: Month[],
): NetWorthMonth[] {
  return months.map((month) => {
    const result: NetWorthMonth = {
      month,
      totalCzk: 0,
      assets: { everyday: 0, savings: 0, investments: 0, retirement: 0 },
      debtCzk: 0,
      carried: false,
      estimated: false,
      missingRate: false,
    }
    for (const { account, months: accountMonths } of series) {
      const entry = accountMonths.find((m) => m.month === month)
      if (!entry) continue
      result.carried ||= entry.carried
      result.estimated ||= entry.estimated
      if (entry.czk === null) {
        result.missingRate = true
        continue
      }
      // Balances are signed: a card's debt is negative and lowers net worth (AC-5).
      result.totalCzk += entry.czk
      if (entry.czk < 0) result.debtCzk += entry.czk
      else result.assets[ACCOUNT_GROUP[account.type]] += entry.czk
    }
    return result
  })
}

/** Net worth at the end of a month, in the currency shown. */
export type WorthMonth = {
  total: number
  /** What the accounts opened that month opened with: not a gain or a loss. */
  added: number
  missingRate: boolean
}

/**
 * How net worth changed over the last `span` months, or since the first one when there are fewer:
 * this month against the end of the month `months` earlier, without what accounts opened since then
 * opened with (MON-115). Null when a percentage would mislead (nothing or a debt at the start, a
 * debt now, tenfold growth) or a rate is missing at either end.
 * In the currency shown, so in EUR or USD the change of the rate is part of it (ADR 0011).
 */
export function netWorthChange(
  history: WorthMonth[],
  span = Infinity,
): { months: number; tenths: number } | null {
  const months = Math.min(span, history.length - 1)
  if (months < 1) return null
  const now = history.at(-1)!
  const start = history.at(-1 - months)!
  if (now.missingRate || start.missingRate) return null
  const added = history.slice(-months).reduce((sum, m) => sum + m.added, 0)
  const total = now.total - added
  if (start.total <= 0 || now.total < 0 || total < 0) return null
  const tenths = divideRounded(
    BigInt(total - start.total) * 1000n,
    BigInt(start.total),
  )
  return tenths < MAX_CHANGE ? { months, tenths: toSafeNumber(tenths) } : null
}

/**
 * Net worth of every account, archived ones too, for tests. A screen passes its accounts through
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

/** The main category of a category: itself unless it is a subcategory (ADR 0015). */
export type MainOf = (categoryId: string) => string

export function mainCategoryOf(
  categories: { id: string; parentId: string | null }[],
): MainOf {
  const parents = new Map(categories.map((c) => [c.id, c.parentId]))
  return (id) => parents.get(id) ?? id
}

/** A month's sums by category, added up under the main ones. */
export function sumByMain(
  byCategory: Record<string, number>,
  mainOf: MainOf,
): Record<string, number> {
  const sums = new Map<string, bigint>()
  for (const [id, amount] of Object.entries(byCategory)) {
    const main = mainOf(id)
    sums.set(main, (sums.get(main) ?? 0n) + BigInt(amount))
  }
  return Object.fromEntries([...sums].map(([id, s]) => [id, toSafeNumber(s)]))
}

export type CategorySpending = {
  categoryId: string
  /** This month, in the currency shown. */
  total: number
  /** Average of the previous months in the window; null without history. */
  average: number | null
  /** This month against the average, in whole percent; null without an average to compare with. */
  changePercent: number | null
  /**
   * What a main category with spending in subcategories is made of. The part with its own id is
   * what was entered straight to it.
   */
  parts?: CategorySpending[]
}

export type SpendingReport = {
  month: Month
  categories: CategorySpending[]
  /** How many previous months the average covers (charts say so with little history). */
  monthsInAverage: number
  /** The average of all spending in those months; null without history. */
  average: number | null
  estimated: boolean
  missingRate: boolean
}

type SpendingOptions = {
  month: Month
  previousMonths?: number
  monthStart: MonthStart
  /** Converts a month's CZK sum to the currency shown (`Display.inMonth`); CZK without it. */
  show?: (czkMinor: number, month: Month) => number
  /** Adds subcategories up under their main ones; without it each category is on its own. */
  mainOf?: MainOf
}

/**
 * Expenses per category this month next to the average of up to `previousMonths` earlier months,
 * counted from the first month with any transaction. Transfers never count as spending (AC-2, AC-9).
 */
export function computeSpending(
  accounts: ListedAccount[],
  transactions: Transaction[],
  book: RateBook,
  {
    month,
    previousMonths = 6,
    monthStart,
    show = (czkMinor) => czkMinor,
    mainOf = (id) => id,
  }: SpendingOptions,
): SpendingReport {
  const currencyOf = new Map(accounts.map((a) => [a.id, a.currency]))
  const firstDay = transactions.reduce<Day | null>(
    (first, tx) => (first === null || tx.date < first ? tx.date : first),
    null,
  )
  const firstMonth = firstDay && monthOf(firstDay, monthStart)
  let windowStart = addMonths(month, -previousMonths)
  if (firstMonth && firstMonth > windowStart) windowStart = firstMonth
  const windowEnd = addMonths(month, -1)
  const monthsInAverage =
    windowStart <= windowEnd ? monthsBetween(windowStart, windowEnd).length : 0

  /** CZK by month and category: each month is converted on its own. */
  const sums = new Map<Month, Map<string, bigint>>()
  let estimated = false
  let missingRate = false
  for (const tx of transactions) {
    if (tx.kind !== 'expense' || !tx.categoryId) continue
    const txMonth = monthOf(tx.date, monthStart)
    if (txMonth !== month && (txMonth < windowStart || txMonth > windowEnd))
      continue
    const converted = convertToCzk(
      book,
      tx.amountMinor,
      currencyOf.get(tx.accountId)!,
      tx.date,
    )
    estimated ||= converted.estimated
    if (converted.czk === null) {
      missingRate = true
      continue
    }
    const byCategory = sums.get(txMonth) ?? new Map<string, bigint>()
    sums.set(txMonth, byCategory)
    byCategory.set(
      tx.categoryId,
      (byCategory.get(tx.categoryId) ?? 0n) + BigInt(converted.czk),
    )
  }
  const shown = (czk: bigint, inMonth: Month) =>
    BigInt(show(toSafeNumber(czk), inMonth))
  const earlier = [...sums].filter(([m]) => m !== month)
  const ids = new Set([...sums.values()].flatMap((m) => [...m.keys()]))
  const averageOf = (sum: bigint) =>
    monthsInAverage === 0 ? null : divideRounded(sum, BigInt(monthsInAverage))
  /** One line of the report: a category's own spending, or a group's together. */
  const line = (categoryId: string, members: string[]): CategorySpending => {
    const spent = (of: Map<string, bigint> | undefined) =>
      members.reduce((all, id) => all + (of?.get(id) ?? 0n), 0n)
    const total = shown(spent(sums.get(month)), month)
    const average = averageOf(
      earlier.reduce((all, [m, of]) => all + shown(spent(of), m), 0n),
    )
    return {
      categoryId,
      total: toSafeNumber(total),
      average: average === null ? null : toSafeNumber(average),
      changePercent: average
        ? toSafeNumber(divideRounded((total - average) * 100n, average))
        : null,
    }
  }
  const largestFirst = (a: CategorySpending, b: CategorySpending) =>
    b.total - a.total
  const groups = Map.groupBy(ids, mainOf)
  const categories = [...groups].map(([main, members]) => ({
    ...line(main, members),
    ...(members.some((id) => id !== main) && {
      parts: members.map((id) => line(id, [id])).sort(largestFirst),
    }),
  }))
  const average = averageOf(
    earlier.reduce(
      (all, [m, of]) =>
        all +
        shown(
          [...of.values()].reduce((a, b) => a + b, 0n),
          m,
        ),
      0n,
    ),
  )
  categories.sort(largestFirst)
  return {
    month,
    categories,
    monthsInAverage,
    average: average === null ? null : toSafeNumber(average),
    estimated,
    missingRate,
  }
}

export async function spendingByCategory(
  db: Db,
  userId: string,
  options: SpendingOptions,
) {
  const [accounts, transactions, book] = await Promise.all([
    listAccounts(db, userId),
    listTransactions(db, userId),
    loadRateBook(db),
  ])
  return computeSpending(accounts, transactions, book, options)
}

export type MonthFlow = {
  month: Month
  /** Expenses in CZK minor units (transfers never count). */
  spentCzk: number
  /** The same expenses by category id; a category without any is left out. */
  spentByCategory: Record<string, number>
  /** Income in CZK minor units. */
  incomeCzk: number
  estimated: boolean
  missingRate: boolean
}

/** Expenses and income per month in CZK, at each transaction's day rate (R-12 trend). */
export function computeMonthlyFlows(
  accounts: ListedAccount[],
  transactions: Transaction[],
  book: RateBook,
  months: Month[],
  monthStart: MonthStart,
): MonthFlow[] {
  const currencyOf = new Map(accounts.map((a) => [a.id, a.currency]))
  const byMonth = new Map(
    months.map((month) => [
      month,
      {
        month,
        spent: 0n,
        byCategory: new Map<string, bigint>(),
        income: 0n,
        estimated: false,
        missingRate: false,
      },
    ]),
  )
  for (const tx of transactions) {
    if (tx.kind === 'transfer') continue
    const entry = byMonth.get(monthOf(tx.date, monthStart))
    if (!entry) continue
    const converted = convertToCzk(
      book,
      tx.amountMinor,
      currencyOf.get(tx.accountId)!,
      tx.date,
    )
    entry.estimated ||= converted.estimated
    if (converted.czk === null) {
      entry.missingRate = true
      continue
    }
    if (tx.kind === 'expense') {
      const amount = BigInt(converted.czk)
      entry.spent += amount
      if (tx.categoryId)
        entry.byCategory.set(
          tx.categoryId,
          (entry.byCategory.get(tx.categoryId) ?? 0n) + amount,
        )
    } else entry.income += BigInt(converted.czk)
  }
  return [...byMonth.values()].map((e) => ({
    month: e.month,
    spentCzk: toSafeNumber(e.spent),
    spentByCategory: Object.fromEntries(
      [...e.byCategory].map(([id, sum]) => [id, toSafeNumber(sum)]),
    ),
    incomeCzk: toSafeNumber(e.income),
    estimated: e.estimated,
    missingRate: e.missingRate,
  }))
}

/** Income, spending and what was left of them over several months. */
export function flowTotals(flows: { spent: number; income: number }[]): {
  income: number
  spent: number
  /** Income less spending: negative when more was spent. */
  saved: number
  /** The saved share of income in whole percent; null when nothing was saved. */
  savedPercent: number | null
} {
  const sum = (of: (flow: (typeof flows)[number]) => number) =>
    flows.reduce((total, flow) => total + BigInt(of(flow)), 0n)
  const income = sum((f) => f.income)
  const spent = sum((f) => f.spent)
  const saved = income - spent
  return {
    income: toSafeNumber(income),
    spent: toSafeNumber(spent),
    saved: toSafeNumber(saved),
    savedPercent:
      saved > 0n ? toSafeNumber(divideRounded(saved * 100n, income)) : null,
  }
}

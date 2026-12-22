import 'server-only'
import { cache } from 'react'
import {
  addMonths,
  lastDayOf,
  monthOf,
  monthsBetween,
  todayInPrague,
} from '@/server/money/calendar.ts'
import {
  budgetsFor,
  computeBudgets,
  listBudgets,
  type BudgetReport,
  type BudgetUse,
} from '@/server/money/budgets.ts'
import { dayTotals, monthInNumbers } from '@/server/money/entries.ts'
import {
  getMonthStart,
  listAccounts,
  listCategories,
  listMonthValues,
  listTransactions,
} from '@/server/money/ledger.ts'
import { loadRateBook } from '@/server/money/rates.ts'
import {
  listRecurring,
  listRecurringMonths,
  occurrencesOf,
  recurringTotals,
  type Occurrence,
  type RecurringTotals,
} from '@/server/money/recurring.ts'
import {
  changeThisYear,
  computeMonthEndBalances,
  computeMonthlyFlows,
  computeNetWorth,
  computeSpending,
  flowTotals,
  netWorthChange,
  convertToCzk,
  monthEndBalances,
} from '@/server/money/reports.ts'
import {
  categoryScores,
  lastUsedAccountId,
  newestFirst,
} from '@/server/money/usage.ts'
import type {
  AccountColor,
  AccountGroup,
  AccountIcon,
  CategoryIcon,
  MonthStart,
} from '@/server/money/types.ts'
import { getDb } from './db.ts'

/** The day the user's month starts on (ADR 0008), read once per request. */
export const monthStartOf = cache((userId: string) =>
  getMonthStart(getDb(), userId),
)

/**
 * Every account of the user with today's balance in its own currency and in CZK. The caller has
 * already called requireUser(); `userId` comes from it, never from the request.
 */
export async function accountsWithBalances(userId: string) {
  const today = todayInPrague()
  const monthStart = await monthStartOf(userId)
  const month = monthOf(today, monthStart)
  const series = await monthEndBalances(getDb(), userId, {
    from: month,
    to: month,
    today,
    monthStart,
  })
  return series.map(({ account, months }) => ({
    account,
    // Accounts opened later than today have no balance yet; show their opening balance.
    balance: months[0] ?? {
      month,
      minor: account.openingBalanceMinor,
      czk: null,
      carried: false,
      carriedFrom: null,
      estimated: false,
    },
  }))
}

/**
 * Účty: every account with today's balance, its change this year (R-28) and its last 12 months.
 * Cached for one request, because the screen's header and its content load apart.
 */
export const accountsOverview = cache(async (userId: string) => {
  const today = todayInPrague()
  const monthStart = await monthStartOf(userId)
  const current = monthOf(today, monthStart)
  const yearAgo = addMonths(current, -11)
  const lastDecember = `${Number(current.slice(0, 4)) - 1}-12`
  const series = await monthEndBalances(getDb(), userId, {
    from: lastDecember < yearAgo ? lastDecember : yearAgo,
    to: current,
    today,
    monthStart,
  })
  return {
    today,
    /** The user's current month and its last day. */
    month: current,
    monthEnd: lastDayOf(current, monthStart),
    items: series.map((one) => ({
      account: one.account,
      // Accounts opened later than today have no balance yet; show their opening balance.
      balance: one.months.find((m) => m.month === current) ?? {
        month: current,
        minor: one.account.openingBalanceMinor,
        czk: null,
        carried: false,
        carriedFrom: null,
        estimated: false,
      },
      changeThisYear: changeThisYear(one, today, monthStart),
      months: one.months.filter((m) => m.month >= yearAgo),
    })),
  }
})

export async function categoriesOf(userId: string) {
  return listCategories(getDb(), userId)
}

export { todayInPrague }

// ---- Quick add and the transaction list ----

export type QuickAddData = {
  today: string
  accounts: {
    id: string
    name: string
    currency: 'CZK' | 'EUR' | 'USD'
    valueTracked: boolean
  }[]
  /** Active categories, most used and recent first. */
  categories: {
    id: string
    kind: 'expense' | 'income'
    name: string
    icon: CategoryIcon
  }[]
  lastAccountId: string | null
}

const VALUE_TRACKED_TYPES = new Set([
  'brokerage',
  'crypto',
  'managed_fund',
  'retirement',
])

export async function quickAddData(userId: string): Promise<QuickAddData> {
  const db = getDb()
  const [accounts, categories, transactions] = await Promise.all([
    listAccounts(db, userId),
    listCategories(db, userId),
    listTransactions(db, userId),
  ])
  const scores = categoryScores(transactions)
  return {
    today: todayInPrague(),
    accounts: accounts
      .filter((a) => !a.archived)
      .sort((a, b) => a.name.localeCompare(b.name, 'cs'))
      .map((a) => ({
        id: a.id,
        name: a.name,
        currency: a.currency,
        valueTracked: VALUE_TRACKED_TYPES.has(a.type),
      })),
    categories: categories
      .filter((c) => !c.archived)
      .sort(
        (a, b) =>
          (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0) ||
          a.name.localeCompare(b.name, 'cs'),
      )
      .map((c) => ({ id: c.id, kind: c.kind, name: c.name, icon: c.icon })),
    lastAccountId: lastUsedAccountId(transactions),
  }
}

export type TransactionItem = {
  id: string
  kind: 'expense' | 'income' | 'transfer'
  date: string
  amountMinor: number
  currency: 'CZK' | 'EUR' | 'USD'
  accountId: string
  accountName: string
  categoryId: string | null
  categoryName: string | null
  categoryIcon: CategoryIcon | null
  toAccountId: string | null
  toAccountName: string | null
  toAmountMinor: number | null
  toCurrency: 'CZK' | 'EUR' | 'USD' | null
  what: string | null
  note: string | null
  /** The amount in CZK, for foreign-currency rows and day totals. */
  czk: number | null
  estimated: boolean
}

/** The user's transactions, newest first, with names and CZK values; optionally one account's. */
export async function transactionItems(
  userId: string,
  { accountId }: { accountId?: string } = {},
): Promise<TransactionItem[]> {
  const db = getDb()
  const [accounts, categories, transactions, book] = await Promise.all([
    listAccounts(db, userId),
    listCategories(db, userId),
    listTransactions(db, userId),
    loadRateBook(db),
  ])
  const accountById = new Map(accounts.map((a) => [a.id, a]))
  const categoryById = new Map(categories.map((c) => [c.id, c]))
  return transactions
    .filter(
      (tx) =>
        !accountId ||
        tx.accountId === accountId ||
        tx.toAccountId === accountId,
    )
    .sort(newestFirst)
    .map((tx) => {
      const account = accountById.get(tx.accountId)!
      const to = tx.toAccountId ? accountById.get(tx.toAccountId)! : null
      const category = tx.categoryId ? categoryById.get(tx.categoryId) : null
      const converted = convertToCzk(
        book,
        tx.amountMinor,
        account.currency,
        tx.date,
      )
      return {
        id: tx.id,
        kind: tx.kind,
        date: tx.date,
        amountMinor: tx.amountMinor,
        currency: account.currency,
        accountId: account.id,
        accountName: account.name,
        categoryId: tx.categoryId,
        categoryName: category?.name ?? null,
        categoryIcon: category?.icon ?? null,
        toAccountId: to?.id ?? null,
        toAccountName: to?.name ?? null,
        toAmountMinor: tx.toAmountMinor,
        toCurrency: to?.currency ?? null,
        what: tx.what,
        note: tx.note,
        czk: converted.czk,
        estimated: converted.estimated,
      }
    })
}

/**
 * Transakce: every entry with the day totals for all accounts and for each filter, and the month
 * in numbers. All sums are made here, so a filter only chooses among them.
 */
export const transactionsOverview = cache(async (userId: string) => {
  const [items, monthStart] = await Promise.all([
    transactionItems(userId),
    monthStartOf(userId),
  ])
  const today = todayInPrague()
  const used = new Map<string, { id: string; name: string; entries: number }>()
  const use = (id: string | null, name: string | null) => {
    if (id === null || name === null) return
    const account = used.get(id) ?? { id, name, entries: 0 }
    account.entries += 1
    used.set(id, account)
  }
  for (const item of items) {
    use(item.accountId, item.accountName)
    use(item.toAccountId, item.toAccountName)
  }
  return {
    today,
    items,
    totals: dayTotals(items),
    /** Accounts with entries, the most used first. */
    accounts: [...used.values()]
      .sort(
        (a, b) => b.entries - a.entries || a.name.localeCompare(b.name, 'cs'),
      )
      .map(({ id, name }) => ({ id, name, totals: dayTotals(items, id) })),
    month: monthInNumbers(items, monthOf(today, monthStart), monthStart),
    monthStart,
  }
})

// ---- Monthly investment values (R-8, W-5) ----

export type MonthValuesData = {
  /** Last month (whose values are due once the month has turned) and this month. */
  months: [string, string]
  accounts: {
    id: string
    name: string
    currency: 'CZK' | 'EUR' | 'USD'
    icon: AccountIcon
    color: AccountColor
    /**
     * Per month: the stored value, or null; the value that counts; and the month that one was
     * entered for, null while it is still the opening value.
     */
    values: Record<
      string,
      { stored: number | null; shown: number; from: string | null }
    >
  }[]
  monthStart: MonthStart
  /** Accounts without a value for last month (W-5 reminder). */
  dueCount: number
}

export async function monthValuesData(
  userId: string,
): Promise<MonthValuesData> {
  const today = todayInPrague()
  const monthStart = await monthStartOf(userId)
  const current = monthOf(today, monthStart)
  const previous = addMonths(current, -1)
  const db = getDb()
  const [series, stored] = await Promise.all([
    monthEndBalances(db, userId, {
      from: previous,
      to: current,
      today,
      monthStart,
    }),
    listMonthValues(db, userId),
  ])
  const storedValue = (accountId: string, month: string) =>
    stored.find((v) => v.accountId === accountId && v.month === month)
      ?.valueMinor ?? null
  const accounts = series
    .filter(
      ({ account }) =>
        VALUE_TRACKED_TYPES.has(account.type) && !account.archived,
    )
    .sort((a, b) => a.account.name.localeCompare(b.account.name, 'cs'))
    .map(({ account, months }) => ({
      id: account.id,
      name: account.name,
      currency: account.currency,
      icon: account.icon,
      color: account.color,
      values: Object.fromEntries(
        months.map((m) => {
          const from = m.carriedFrom ?? m.month
          return [
            m.month,
            {
              stored: storedValue(account.id, m.month),
              shown: m.minor,
              from: storedValue(account.id, from) === null ? null : from,
            },
          ]
        }),
      ),
    }))
  const dueCount = accounts.filter(
    (a) =>
      a.values[previous] !== undefined && a.values[previous].stored === null,
  ).length
  return { months: [previous, current], monthStart, accounts, dueCount }
}

/**
 * One account's page: what Účty knows about it, and the months it has an entered value for. Null
 * when the user has no such account; another user's id is simply not found.
 */
export const accountDetail = cache(async (userId: string, id: string) => {
  const [{ items, today, month }, values] = await Promise.all([
    accountsOverview(userId),
    listMonthValues(getDb(), userId),
  ])
  const item = items.find((i) => i.account.id === id)
  if (!item) return null
  const entered = values.filter((v) => v.accountId === id).map((v) => v.month)
  return { ...item, today, month, entered }
})

// ---- Budgets (R-14, AC-10, ADR 0009) ----

type BudgetCategory = { id: string; name: string; icon: CategoryIcon }

export type BudgetsData = Omit<BudgetReport, 'categories'> & {
  monthStart: MonthStart
  /** Categories with a budget, the largest budget first. */
  budgeted: (BudgetCategory & BudgetUse)[]
  /** The other expense categories. An archived one is listed only while the month has its spending. */
  others: (BudgetCategory & { spentCzk: number; archived: boolean })[]
}

/** This month's budgets against its spending, for Plán and Přehled. */
export const budgetsOverview = cache(
  async (userId: string): Promise<BudgetsData> => {
    const db = getDb()
    const today = todayInPrague()
    const [accounts, categories, transactions, book, stored, monthStart] =
      await Promise.all([
        listAccounts(db, userId),
        listCategories(db, userId),
        listTransactions(db, userId),
        loadRateBook(db),
        listBudgets(db, userId),
        monthStartOf(userId),
      ])
    const month = monthOf(today, monthStart)
    const [flow] = computeMonthlyFlows(
      accounts,
      transactions,
      book,
      [month],
      monthStart,
    )
    const spending = categories.filter((c) => c.kind === 'expense')
    // An archived category takes no new entries, so its budget no longer counts.
    const active = new Set(spending.filter((c) => !c.archived).map((c) => c.id))
    const budgets = new Map(
      [...budgetsFor(stored, month)].filter(([id]) => active.has(id)),
    )
    const { categories: used, ...report } = computeBudgets(
      budgets,
      flow,
      today,
      monthStart,
    )
    const byId = new Map(spending.map((c) => [c.id, c]))
    return {
      ...report,
      monthStart,
      budgeted: used.map(({ categoryId, ...use }) => {
        const { id, name, icon } = byId.get(categoryId)!
        return { id, name, icon, ...use }
      }),
      others: spending
        .filter((c) => !budgets.has(c.id))
        .map(({ id, name, icon, archived }) => ({
          id,
          name,
          icon,
          archived,
          spentCzk: flow.spentByCategory[id] ?? 0,
        }))
        .filter((c) => !c.archived || c.spentCzk > 0)
        .sort(
          (a, b) =>
            b.spentCzk - a.spentCzk || a.name.localeCompare(b.name, 'cs'),
        ),
    }
  },
)

// ---- Recurring payments (R-15, R-16, ADR 0010) ----

/** What a recurring payment, or one month of it, looks like on a screen. */
type RecurringLook = {
  name: string
  kind: 'expense' | 'income' | 'transfer'
  amountMinor: number
  currency: 'CZK' | 'EUR' | 'USD'
  toAmountMinor: number | null
  toCurrency: 'CZK' | 'EUR' | 'USD' | null
  accountName: string
  toAccountName: string | null
  categoryName: string | null
  categoryIcon: CategoryIcon | null
  everyMonths: number
  /** An archived account or category takes no entries, so nothing can be confirmed. */
  archived: boolean
}

export type RecurringOccurrence = RecurringLook &
  Omit<Occurrence, 'transactionId'> & { czk: number | null; estimated: boolean }

export type RecurringPayment = RecurringLook & {
  id: string
  accountId: string
  categoryId: string | null
  toAccountId: string | null
  /** The first month not decided yet: what editing changes from. */
  nextOn: string
}

export type RecurringData = {
  today: string
  /** Calendar months the calendar can show; the grid is never the user's own month (ADR 0010). */
  months: string[]
  occurrences: RecurringOccurrence[]
  totals: Record<string, RecurringTotals>
  /** Those that go on, the next due first. */
  payments: RecurringPayment[]
  /** Whether there ever was one, ended ones too. */
  any: boolean
}

/** The calendar, what waits for a confirmation, and the payments themselves. */
export const recurringOverview = cache(
  async (userId: string): Promise<RecurringData> => {
    const db = getDb()
    const today = todayInPrague()
    const current = today.slice(0, 7)
    const to = addMonths(current, 12)
    const [accounts, categories, transactions, book, payments, decisions] =
      await Promise.all([
        listAccounts(db, userId),
        listCategories(db, userId),
        listTransactions(db, userId),
        loadRateBook(db),
        listRecurring(db, userId),
        listRecurringMonths(db, userId),
      ])
    const accountById = new Map(accounts.map((a) => [a.id, a]))
    const categoryById = new Map(categories.map((c) => [c.id, c]))
    const transactionById = new Map(transactions.map((t) => [t.id, t]))
    const paymentById = new Map(payments.map((p) => [p.id, p]))

    /** The payment as set up, or a confirmed month as it was really recorded. */
    const look = (
      from: Pick<
        (typeof transactions)[number],
        | 'kind'
        | 'accountId'
        | 'toAccountId'
        | 'categoryId'
        | 'amountMinor'
        | 'toAmountMinor'
      >,
      payment: (typeof payments)[number],
    ): RecurringLook => {
      const account = accountById.get(from.accountId)!
      const target = from.toAccountId
        ? accountById.get(from.toAccountId)!
        : null
      const category = from.categoryId
        ? categoryById.get(from.categoryId)!
        : null
      return {
        name: payment.name,
        kind: from.kind,
        amountMinor: from.amountMinor,
        currency: account.currency,
        toAmountMinor: from.toAmountMinor,
        toCurrency: target?.currency ?? null,
        accountName: account.name,
        toAccountName: target?.name ?? null,
        categoryName: category?.name ?? null,
        categoryIcon: category?.icon ?? null,
        everyMonths: payment.everyMonths,
        archived:
          account.archived || !!target?.archived || !!category?.archived,
      }
    }

    const all = occurrencesOf(
      payments,
      decisions,
      new Set(transactionById.keys()),
      { today, to },
    )
    const occurrences = all.map(({ transactionId, ...occurrence }) => {
      const recorded = transactionId ? transactionById.get(transactionId) : null
      const payment = paymentById.get(occurrence.recurringId)!
      const shown = look(recorded ?? payment, payment)
      const { czk, estimated } = convertToCzk(
        book,
        shown.amountMinor,
        shown.currency,
        recorded?.date ?? occurrence.dueOn,
      )
      return { ...shown, ...occurrence, czk, estimated }
    })
    const first = occurrences[0]?.month ?? current
    const months = monthsBetween(first < current ? first : current, to)
    return {
      today,
      months,
      occurrences,
      totals: Object.fromEntries(
        months.map((month) => [
          month,
          recurringTotals(occurrences.filter((o) => o.month === month)),
        ]),
      ),
      payments: payments
        .filter((p) => !p.ended)
        .map((p) => ({
          ...look(p, p),
          id: p.id,
          accountId: p.accountId,
          categoryId: p.categoryId,
          toAccountId: p.toAccountId,
          nextOn:
            occurrences.find(
              (o) =>
                o.recurringId === p.id &&
                (o.state === 'due' || o.state === 'planned'),
            )?.dueOn ?? p.startsOn,
        }))
        .sort(
          (a, b) =>
            a.nextOn.localeCompare(b.nextOn) ||
            a.name.localeCompare(b.name, 'cs'),
        ),
      any: payments.length > 0,
    }
  },
)

// ---- Dashboard and charts (AC-7, R-10 to R-12) ----

export type ChartRange = '6' | '12' | 'all'

export type InsightsData = {
  today: string
  monthStart: MonthStart
  /** Every month since the first account opened, this one last; the charts show their end. */
  months: string[]
  /** Whether there is an active account, so anything to draw. */
  hasAccounts: boolean
  /** The day of the earliest transaction; null before the first one. */
  firstEntry: string | null
  /** One per month. */
  netWorth: {
    month: string
    total: number
    /** What is owned, by Účty's groups; with the debt (zero or negative) it makes the total. */
    assets: Record<AccountGroup, number>
    debt: number
    estimated: boolean
    missingRate: boolean
  }[]
  /** One per month. */
  flows: {
    month: string
    spent: number
    income: number
    /** Some EUR or USD entry had no rate at all and is left out of this month's sums. */
    missingRate: boolean
  }[]
  /** Spending of every category that has any, one value per month; the largest of the year first. */
  categories: {
    id: string
    name: string
    icon: CategoryIcon
    spent: number[]
  }[]
  /** What the server computes over the last 6 or 12 months, or all of them. */
  ranges: Record<
    ChartRange,
    {
      /** Net worth against `months` ago; null when a percentage would mislead. */
      change: { months: number; tenths: number } | null
      /** This month against the average of the range's earlier months. */
      spending: {
        monthsInAverage: number
        average: number | null
        categories: {
          id: string
          name: string
          icon: CategoryIcon
          total: number
          average: number | null
          changePercent: number | null
        }[]
      }
      income: number
      spent: number
      saved: number
      savedPercent: number | null
    }
  >
}

export async function insightsData(userId: string): Promise<InsightsData> {
  const db = getDb()
  const today = todayInPrague()
  const [accounts, categories, transactions, values, book, monthStart] =
    await Promise.all([
      listAccounts(db, userId),
      listCategories(db, userId),
      listTransactions(db, userId),
      listMonthValues(db, userId),
      loadRateBook(db),
      monthStartOf(userId),
    ])
  const current = monthOf(today, monthStart)
  const firstDay = accounts.reduce<string | null>(
    (first, a) => (first === null || a.openedOn < first ? a.openedOn : first),
    null,
  )
  const firstOpened = firstDay && monthOf(firstDay, monthStart)
  const from = firstOpened && firstOpened < current ? firstOpened : current
  const months = monthsBetween(from, current)
  const series = computeMonthEndBalances(accounts, transactions, values, book, {
    from,
    to: current,
    today,
    monthStart,
  })
  const netWorth = computeNetWorth(series, months)
  const flows = computeMonthlyFlows(
    accounts,
    transactions,
    book,
    months,
    monthStart,
  )
  const categoryById = new Map(categories.map((c) => [c.id, c]))
  const look = (id: string) => ({
    id,
    name: categoryById.get(id)?.name ?? '',
    icon: categoryById.get(id)?.icon ?? 'tag',
  })
  const rangeOf = (span: number) => {
    const report = computeSpending(accounts, transactions, book, {
      month: current,
      previousMonths: span - 1,
      monthStart,
    })
    const totals = flowTotals(flows.slice(-span))
    return {
      change: netWorthChange(netWorth, span),
      spending: {
        monthsInAverage: report.monthsInAverage,
        average: report.averageCzk,
        categories: report.categories.map((c) => ({
          ...look(c.categoryId),
          total: c.totalCzk,
          average: c.averageCzk,
          changePercent: c.changePercent,
        })),
      },
      income: totals.incomeCzk,
      spent: totals.spentCzk,
      saved: totals.savedCzk,
      savedPercent: totals.savedPercent,
    }
  }
  const sum = (amounts: number[]) => amounts.reduce((a, b) => a + b, 0)
  const spentIds = new Set(flows.flatMap((f) => Object.keys(f.spentByCategory)))
  return {
    today,
    monthStart,
    months,
    hasAccounts: accounts.some((a) => !a.archived),
    firstEntry: transactions.reduce<string | null>(
      (first, t) => (first === null || t.date < first ? t.date : first),
      null,
    ),
    netWorth: netWorth.map((m) => ({
      month: m.month,
      total: m.totalCzk,
      assets: m.assets,
      debt: m.debtCzk,
      estimated: m.estimated,
      missingRate: m.missingRate,
    })),
    flows: flows.map((f) => ({
      month: f.month,
      spent: f.spentCzk,
      income: f.incomeCzk,
      missingRate: f.missingRate,
    })),
    categories: [...spentIds]
      .map((id) => ({
        ...look(id),
        spent: flows.map((f) => f.spentByCategory[id] ?? 0),
      }))
      .sort(
        (a, b) =>
          sum(b.spent.slice(-12)) - sum(a.spent.slice(-12)) ||
          a.name.localeCompare(b.name, 'cs'),
      ),
    ranges: { 6: rangeOf(6), 12: rangeOf(12), all: rangeOf(months.length) },
  }
}

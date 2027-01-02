import 'server-only'
import {
  lastValueMonth,
  nextValueMonth,
  reminderClosed,
  valueDue,
} from '@/server/money/reminders.ts'
import type { ValueReminder } from '@/server/money/types.ts'
import { cache } from 'react'
import { getWords } from '@/ui/use-words.server.ts'
import {
  addDays,
  addMonths,
  lastDayOf,
  monthOf,
  monthsBetween,
  nowInPrague,
  todayInPrague,
} from '@/server/money/calendar.ts'
import {
  activeBudgets,
  computeBudgets,
  coverOf,
  listBudgets,
  spentByDay,
  type BudgetReport,
  type BudgetUse,
} from '@/server/money/budgets.ts'
import {
  computeForecast,
  listForecasts,
  purchasesIn,
  roundsOf,
  type Forecast,
  type Round,
} from '@/server/money/forecasts.ts'
import {
  moreLikeThese,
  showForecast,
  type ShownForecast,
} from '@/server/money/forecast-view.ts'
import { byGroup } from '@/server/money/account-order.ts'
import { firstOfDays, GROUP_DAYS, groupsByDay } from '@/server/money/by-day.ts'
import { netWorthByWeek } from '@/server/money/by-week.ts'
import {
  firstWorthDay,
  worthByMonth,
  worthGraph,
  worthPeriods,
  type WorthGraph,
  type WorthPeriod,
} from '@/server/money/worth-graph.ts'
import { everydayBalance, TREND_DAYS } from '@/server/money/everyday.ts'
import { displayIn, type Display } from '@/server/money/display.ts'
import {
  dayTotals,
  LIST_STEP,
  monthInNumbers,
  newestDays,
  type DayTotal,
} from '@/server/money/entries.ts'
import {
  countByAccount,
  getSettings,
  listAccounts,
  listDeletedAccounts,
  listCategories,
  listMonthValues,
  listTransactions,
} from '@/server/money/ledger.ts'
import { loadRateBook } from '@/server/money/rates.ts'
import {
  confirmAutomatic,
  listRecurring,
  listRecurringMonths,
  nextDueOn,
  occurrencesOf,
  recurringTotals,
  type Occurrence,
} from '@/server/money/recurring.ts'
import {
  changeThisYear,
  computeMonthEndBalances,
  computeMonthlyFlows,
  countedAccounts,
  computeSpending,
  mainCategoryOf,
  sumByMain,
  flowTotals,
  convertToCzk,
  type CategorySpending,
} from '@/server/money/reports.ts'
import {
  categoryScores,
  lastUsedAccountId,
  pastDescriptions,
  type PastDescription,
  newestFirst,
} from '@/server/money/usage.ts'
import {
  CALENDAR_MONTH,
  VALUE_TRACKED,
  type ColorName,
  type IconName,
  type Currency,
  type Day,
  type MonthStart,
} from '@/server/money/types.ts'
import { getDb } from './db.ts'

// ---- Lists read once per request (MON-141) ----
//
// Every part of a page asks for these, and React's cache() answers all of them with one query. It
// lasts for one render: nothing is shared between requests or users, and the render after a save
// reads anew. A server action runs outside a render, where cache() keeps nothing, so code that writes
// and then reads again is safe. Callers share the same lists: never sort or change one in place.

const rateBook = cache(() => loadRateBook(getDb()))

const accountsOf = cache((userId: string) => listAccounts(getDb(), userId))

export const categoriesOf = cache((userId: string) =>
  listCategories(getDb(), userId),
)

/** Per user, what is being recorded at the moment: requests that come together wait for one. */
const recording = new Map<string, ReturnType<typeof recordAutomatic>>()

/** Also for the export. Never throws, so neither depends on it. */
export async function recordAutomatic(userId: string) {
  try {
    return await confirmAutomatic(getDb(), userId, nowInPrague())
  } catch (error) {
    // The screen still opens and the export still downloads; what was not recorded waits for a tap or the next time. Another
    // server may have been recording it, so the lists are read again.
    console.error(
      'Automatic confirmation failed:',
      error instanceof Error ? error.message : error,
    )
    return { changed: true, next: null }
  }
}

/** Records the automatic payments whose time has passed (ADR 0010), once per request. */
const automaticOf = cache((userId: string) => {
  let running = recording.get(userId)
  if (!running) {
    running = recordAutomatic(userId).finally(() => recording.delete(userId))
    recording.set(userId, running)
  }
  return running
})

/** Reads beside recording the automatic payments, and once more only when one was recorded. */
async function afterAutomatic<T>(userId: string, read: () => Promise<T>) {
  const [{ changed }, found] = await Promise.all([automaticOf(userId), read()])
  return changed ? read() : found
}

const transactionsOf = cache((userId: string) =>
  afterAutomatic(userId, () => listTransactions(getDb(), userId)),
)

const monthValuesOf = cache((userId: string) =>
  listMonthValues(getDb(), userId),
)

/** The user's transactions from a day on. */
const transactionsFrom = async (userId: string, from: Day) =>
  (await transactionsOf(userId)).filter((tx) => tx.date >= from)

/** Every account's balance at the end of each month in the range. */
async function balancesOf(
  userId: string,
  range: Parameters<typeof computeMonthEndBalances>[4],
) {
  const [accounts, transactions, values, book] = await Promise.all([
    accountsOf(userId),
    transactionsOf(userId),
    monthValuesOf(userId),
    rateBook(),
  ])
  return computeMonthEndBalances(accounts, transactions, values, book, range)
}

/** The user's settings, read once per request. */
export const settingsOf = cache((userId: string) =>
  getSettings(getDb(), userId),
)

/** The day the user's month starts on (ADR 0008). */
export const monthStartOf = async (userId: string) =>
  (await settingsOf(userId)).monthStart

/** How the user's totals are shown (ADR 0011). */
export const displayOf = cache(async (userId: string): Promise<Display> => {
  const [{ displayCurrency, monthStart }, book] = await Promise.all([
    settingsOf(userId),
    rateBook(),
  ])
  return displayIn(displayCurrency, book, todayInPrague(), monthStart)
})

/** An amount beside its own currency, in the one totals are shown in. */
export type Converted = {
  minor: number
  currency: Currency
  estimated: boolean
}

/** Null when the amount is in that currency already, or has no rate. */
function convertedOn(
  display: Display,
  day: Day,
  currency: Currency,
  { czk, estimated }: { czk: number | null; estimated: boolean },
): Converted | null {
  if (currency === display.currency || czk === null) return null
  return {
    minor: display.onDay(czk, day),
    currency: display.currency,
    estimated: estimated || display.estimatedOn(day),
  }
}

/**
 * Every account of the user with today's balance in its own currency and in the one shown. The caller has
 * already called requireUser(); `userId` comes from it, never from the request.
 */
export async function accountsWithBalances(userId: string) {
  const today = todayInPrague()
  const [monthStart, display] = await Promise.all([
    monthStartOf(userId),
    displayOf(userId),
  ])
  const month = monthOf(today, monthStart)
  const series = await balancesOf(userId, {
    from: month,
    to: month,
    today,
    monthStart,
  })
  return series.map(({ account, months }) => {
    // Accounts opened later than today have no balance yet; show their opening balance.
    const balance = months[0] ?? {
      month,
      minor: account.openingBalanceMinor,
      czk: null,
      carried: false,
      carriedFrom: null,
      estimated: false,
    }
    return {
      account,
      balance,
      converted: convertedOn(display, today, account.currency, balance),
    }
  })
}

/** How often each account was used in the last 90 days, today included, for Přehled's list. */
export function recentAccountUse(userId: string) {
  const today = todayInPrague()
  return countByAccount(getDb(), userId, {
    from: addDays(today, -89),
    to: today,
  })
}

/**
 * Účty: every account with today's balance, its change this year (R-28) and its last 12 months.
 * Cached for one request, because the screen's header and its content load apart.
 */
export const accountsOverview = cache(async (userId: string) => {
  const today = todayInPrague()
  const [{ monthStart, includeArchived }, display] = await Promise.all([
    settingsOf(userId),
    displayOf(userId),
  ])
  const current = monthOf(today, monthStart)
  const yearAgo = addMonths(current, -11)
  const lastDecember = `${Number(current.slice(0, 4)) - 1}-12`
  const series = await balancesOf(userId, {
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
    display,
    /** Net worth counts archived accounts too (MON-68). */
    includeArchived,
    items: series.map((one) => {
      // Accounts opened later than today have no balance yet; show their opening balance.
      const balance = one.months.find((m) => m.month === current) ?? {
        month: current,
        minor: one.account.openingBalanceMinor,
        czk: null,
        carried: false,
        carriedFrom: null,
        estimated: false,
      }
      return {
        account: one.account,
        balance,
        converted: convertedOn(display, today, one.account.currency, balance),
        changeThisYear: changeThisYear(one, today, monthStart),
        months: one.months.filter((m) => m.month >= yearAgo),
      }
    }),
  }
})

/** The everyday balance with its accounts, both by day (ADR 0020), or null without any. */
export async function everydayOverview(userId: string) {
  const [{ items, today, month, display }, transactions, book] =
    await Promise.all([
      accountsOverview(userId),
      transactionsFrom(userId, firstOfDays(todayInPrague(), TREND_DAYS)),
      rateBook(),
    ])
  return everydayBalance(
    byGroup(items, (i) => i.account.type),
    transactions,
    { today, month },
    book,
    display,
  )
}

/** Účty's everyday and savings groups by day, each as large as its total there. */
export async function groupDaysOverview(userId: string) {
  const [
    { items, today, month, display, includeArchived },
    transactions,
    book,
  ] = await Promise.all([
    accountsOverview(userId),
    transactionsFrom(userId, firstOfDays(todayInPrague(), GROUP_DAYS)),
    rateBook(),
  ])
  return groupsByDay(
    countedAccounts(items, includeArchived),
    transactions,
    { today, month },
    book,
    display,
  )
}

export { todayInPrague }

// ---- Quick add and the transaction list ----

type AccountChoice = {
  id: string
  name: string
  currency: 'CZK' | 'EUR' | 'USD'
  valueTracked: boolean
  icon: IconName
  color: ColorName
  /** The hash of its own picture, if it has one (R-29). */
  picture: string | null
}

type CategoryChoice = {
  id: string
  kind: 'expense' | 'income'
  name: string
  icon: IconName
  color: ColorName
  /** The main category of a subcategory (ADR 0014). */
  parentId: string | null
}

export type QuickAddData = {
  /** Whose data this is; entries waiting on the device are kept per user. */
  userId: string
  today: string
  /** When today's next automatic payment is recorded: an open app then loads the screen anew. */
  automaticNext?: string | null
  accounts: AccountChoice[]
  /** Active categories, most used and recent first. */
  categories: CategoryChoice[]
  /**
   * Only for correcting an entry that already uses one (ADR 0005, MON-133). Not kept on the device
   * (ADR 0012), so missing without a connection.
   */
  archived?: { accounts: AccountChoice[]; categories: CategoryChoice[] }
  /** Missing on a device whose data an older version of the app stored (MON-113). */
  descriptions?: PastDescription[]
  lastAccountId: string | null
}

export async function quickAddData(userId: string): Promise<QuickAddData> {
  const { compareNames } = await getWords()
  const [accounts, categories, transactions, automatic] = await Promise.all([
    accountsOf(userId),
    categoriesOf(userId),
    transactionsOf(userId),
    automaticOf(userId),
  ])
  const scores = categoryScores(transactions)
  const accountChoice = (a: (typeof accounts)[number]): AccountChoice => ({
    id: a.id,
    name: a.name,
    currency: a.currency,
    valueTracked: VALUE_TRACKED.has(a.type),
    icon: a.icon,
    color: a.color,
    picture: a.picture,
  })
  const categoryChoice = (c: (typeof categories)[number]): CategoryChoice => ({
    id: c.id,
    kind: c.kind,
    name: c.name,
    icon: c.icon,
    color: c.color,
    parentId: c.parentId,
  })
  const active = categories.filter((c) => !c.archived)
  const activeIds = new Set(active.map((c) => c.id))
  return {
    userId,
    today: todayInPrague(),
    automaticNext: automatic.next,
    accounts: byGroup(
      accounts.filter((a) => !a.archived),
      (a) => a.type,
    ).map(accountChoice),
    categories: active
      .sort(
        (a, b) =>
          (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0) ||
          compareNames(a.name, b.name),
      )
      .map(categoryChoice),
    archived: {
      accounts: accounts.filter((a) => a.archived).map(accountChoice),
      categories: categories
        .filter((c) => c.archived)
        .map((c) =>
          // An archived main category is not offered itself, so its name comes along.
          c.parentId && !activeIds.has(c.parentId)
            ? { ...categoryChoice(c), name: c.fullName, parentId: null }
            : categoryChoice(c),
        ),
    },
    descriptions: pastDescriptions(transactions, activeIds),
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
  /** Null when the account was deleted and only this transfer is left of it (ADR 0018). */
  accountName: string | null
  categoryId: string | null
  categoryName: string | null
  categoryIcon: IconName | null
  categoryColor: ColorName | null
  toAccountId: string | null
  /** Null like `accountName`, and when the entry is no transfer. */
  toAccountName: string | null
  toAmountMinor: number | null
  toCurrency: 'CZK' | 'EUR' | 'USD' | null
  /** A transfer with a deleted account: it can be deleted, not changed. */
  locked: boolean
  what: string | null
  note: string | null
  /** The amount in CZK, which totals are summed in. */
  czk: number | null
  estimated: boolean
  /** In the currency totals are shown in, when the entry is in another one. */
  converted: Converted | null
}

/** The user's transactions, newest first, with names and converted values; optionally one account's. */
export async function transactionItems(
  userId: string,
  { accountId }: { accountId?: string } = {},
): Promise<TransactionItem[]> {
  const db = getDb()
  const [accounts, deleted, categories, transactions, book, display] =
    await Promise.all([
      accountsOf(userId),
      listDeletedAccounts(db, userId),
      categoriesOf(userId),
      transactionsOf(userId),
      rateBook(),
      displayOf(userId),
    ])
  const accountById = new Map([...accounts, ...deleted].map((a) => [a.id, a]))
  const nameOf = (a: (typeof accounts)[number]) => (a.deleted ? null : a.name)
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
      const inCzk = convertToCzk(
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
        accountName: nameOf(account),
        categoryId: tx.categoryId,
        categoryName: category?.fullName ?? null,
        categoryIcon: category?.icon ?? null,
        categoryColor: category?.color ?? null,
        toAccountId: to?.id ?? null,
        toAccountName: to && nameOf(to),
        toAmountMinor: tx.toAmountMinor,
        toCurrency: to?.currency ?? null,
        locked: account.deleted || !!to?.deleted,
        what: tx.what,
        note: tx.note,
        ...inCzk,
        converted: convertedOn(display, tx.date, account.currency, inCzk),
      }
    })
}

/** The newest part of a list, in whole days, with what is true of all of it (MON-142). */
export type ListPart = {
  items: TransactionItem[]
  /** Of the days in this part. */
  totals: Record<string, DayTotal>
  /** How many entries there are, with the older ones that are not in this part. */
  count: number
  more: boolean
}

export function listPart(
  items: TransactionItem[],
  atLeast: number,
  accountId: string | undefined,
  display: Display,
): ListPart {
  const newest = newestDays(items, atLeast)
  return {
    items: newest,
    totals: dayTotals(newest, accountId, display),
    count: items.length,
    more: newest.length < items.length,
  }
}

/**
 * Transakce: the newest entries with the day totals for all accounts and for each filter, and the
 * month in numbers. All sums are made here, so a filter only chooses among them. Older entries, and
 * what a search or a filter finds among them, come from `findTransactionsAction`.
 */
export const transactionsOverview = cache(async (userId: string) => {
  const { compareNames } = await getWords()
  const [items, accounts, monthStart, display] = await Promise.all([
    transactionItems(userId),
    accountsOf(userId),
    monthStartOf(userId),
    displayOf(userId),
  ])
  const today = todayInPrague()
  const looks = new Map(accounts.map((a) => [a.id, a]))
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
  const month = monthInNumbers(items, monthOf(today, monthStart), monthStart)
  const newest = listPart(items, LIST_STEP, undefined, display)
  return {
    today,
    newest,
    /** Accounts with entries, the most used first. */
    accounts: [...used.values()]
      .sort((a, b) => b.entries - a.entries || compareNames(a.name, b.name))
      .flatMap(({ id, name }) => {
        const look = looks.get(id)
        if (!look) return []
        const { icon, color, picture } = look
        // Of the newest entries only; the days are whole, so these are the days' real totals.
        const totals = dayTotals(newest.items, id, display)
        return [{ id, name, icon, color, picture, totals }]
      }),
    month: {
      month: month.month,
      currency: display.currency,
      income: display.inMonth(month.incomeCzk, month.month),
      spent: display.inMonth(month.spentCzk, month.month),
      saved: display.inMonth(month.savedCzk, month.month),
      entries: month.entries,
      estimated: month.estimated || display.estimatedIn(month.month),
      missingRate: month.missingRate,
    },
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
    icon: IconName
    color: ColorName
    /** The hash of its own picture, if it has one (R-29). */
    picture: string | null
    /**
     * Per month: the stored value, or null; the value that counts; and the month that one was
     * entered for, null while it is still the opening value.
     */
    values: Record<
      string,
      {
        stored: number | null
        shown: number
        from: string | null
        /** The account's reminder asks for this month's value (R-9). */
        due: boolean
      }
    >
    reminder: ValueReminder
    /** Last month's value is due. */
    due: boolean
    /** The month of the next value due; null without a reminder. */
    next: string | null
  }[]
  monthStart: MonthStart
  /** Accounts whose value for last month is due (W-5, R-9). */
  dueCount: number
  /** The user closed the reminder for last month's values (MON-73). */
  reminderClosed: boolean
}

export async function monthValuesData(
  userId: string,
): Promise<MonthValuesData> {
  const today = todayInPrague()
  const { monthStart, remindersClosedFor } = await settingsOf(userId)
  const current = monthOf(today, monthStart)
  const previous = addMonths(current, -1)
  const [series, stored] = await Promise.all([
    balancesOf(userId, {
      from: previous,
      to: current,
      today,
      monthStart,
    }),
    monthValuesOf(userId),
  ])
  const storedValue = (accountId: string, month: string) =>
    stored.find((v) => v.accountId === accountId && v.month === month)
      ?.valueMinor ?? null
  const tracked = series.filter(
    ({ account }) => VALUE_TRACKED.has(account.type) && !account.archived,
  )
  const accounts = byGroup(tracked, (s) => s.account.type).map(
    ({ account, months }) => {
      const reminder = account.valueReminder
      const entered = stored
        .filter((v) => v.accountId === account.id)
        .map((v) => v.month)
      const openedIn = monthOf(account.openedOn, monthStart)
      const values = Object.fromEntries(
        months.map((m) => {
          const from = m.carriedFrom ?? m.month
          return [
            m.month,
            {
              stored: storedValue(account.id, m.month),
              shown: m.minor,
              from: storedValue(account.id, from) === null ? null : from,
              due: valueDue(reminder, { month: m.month, entered, openedIn }),
            },
          ]
        }),
      )
      return {
        id: account.id,
        name: account.name,
        currency: account.currency,
        icon: account.icon,
        color: account.color,
        picture: account.picture,
        values,
        reminder,
        // Not there when the account opened only this month.
        due: values[previous]?.due ?? false,
        next: nextValueMonth(reminder, lastValueMonth(entered, openedIn)),
      }
    },
  )
  const dueCount = accounts.filter((a) => a.due).length
  return {
    months: [previous, current],
    monthStart,
    accounts,
    dueCount,
    reminderClosed: reminderClosed(remindersClosedFor, previous),
  }
}

/** The pictures of the user's accounts, each once, to use again for another account (R-29). */
export function picturesOf(
  items: { account: { id: string; name: string; picture: string | null } }[],
  exceptId?: string,
) {
  const seen = new Set<string>()
  return items.flatMap(({ account: { id, name, picture } }) => {
    if (!picture || id === exceptId || seen.has(picture)) return []
    seen.add(picture)
    return [{ accountId: id, name, hash: picture }]
  })
}

/**
 * One account's page: what Účty knows about it, and the months it has an entered value for. Null
 * when the user has no such account; another user's id is simply not found.
 */
export const accountDetail = cache(async (userId: string, id: string) => {
  const [{ items, today, month, display, includeArchived }, values] =
    await Promise.all([accountsOverview(userId), monthValuesOf(userId)])
  const item = items.find((i) => i.account.id === id)
  if (!item) return null
  const entered = values.filter((v) => v.accountId === id).map((v) => v.month)
  return {
    ...item,
    includeArchived,
    today,
    month,
    display,
    entered,
    otherPictures: picturesOf(items, id),
  }
})

// ---- Budgets (R-14, AC-10, ADR 0009, ADR 0021) ----

type Look = { id: string; name: string; icon: IconName; color: ColorName }

/** A budget as decided in CZK, with its amounts in the currency shown (ADR 0011). */
export type ShownBudget = BudgetUse & {
  shown: { budget: number; spent: number; left: number }
}

export type BudgetsData = Omit<
  BudgetReport,
  'budgets' | 'total' | 'otherCzk'
> & {
  monthStart: MonthStart
  /** What the shown amounts are in; budgets themselves are set in CZK. */
  currency: Currency
  total: ShownBudget | null
  /**
   * What was left of the total, as shown: all of it at the month's start, then at the end of each day
   * up to today. Empty without a total.
   */
  leftByDay: number[]
  /** Spending no budget covers, as shown. */
  other: number
  /** The budgets that count now, the largest first. */
  budgeted: MonthBudget[]
  /**
   * Main categories in no budget, with the spending no budget covers. An archived one is listed only
   * while the month has any.
   */
  others: (Look & {
    /** As shown. */
    spent: number
    archived: boolean
    /** Some of its subcategories are in a budget, so their spending is not in here. */
    partly: boolean
  })[]
  /**
   * What a budget can cover: expense categories, subcategories after their main one. Archived ones
   * only when a budget has them.
   */
  choices: BudgetChoice[]
}

export type MonthBudget = Look &
  ShownBudget & {
    /** The categories put in it, also archived ones. */
    categoryIds: string[]
    /** The same by name, each with its subcategories that are in another budget. */
    covers: { name: string; without: string[] }[]
  }

export type BudgetChoice = Look & {
  /** With its main category's name. */
  fullName: string
  parentId: string | null
  archived: boolean
}

/** This month's budgets against its spending, for Plán and Přehled. */
export const budgetsOverview = cache(
  async (userId: string): Promise<BudgetsData> => {
    const { compareNames } = await getWords()
    const db = getDb()
    const today = todayInPrague()
    const [
      accounts,
      categories,
      transactions,
      book,
      stored,
      monthStart,
      display,
    ] = await Promise.all([
      accountsOf(userId),
      categoriesOf(userId),
      transactionsOf(userId),
      rateBook(),
      listBudgets(db, userId),
      monthStartOf(userId),
      displayOf(userId),
    ])
    const month = monthOf(today, monthStart)
    const [flow] = computeMonthlyFlows(
      accounts,
      transactions,
      book,
      [month],
      monthStart,
    )
    const spending = categories
      .filter((c) => c.kind === 'expense')
      .sort((a, b) => compareNames(a.name, b.name))
    const active = activeBudgets(stored, spending, month)
    const cover = coverOf(active, spending)
    const { budgets, total, otherCzk, ...report } = computeBudgets(
      active,
      cover,
      flow,
      today,
      monthStart,
    )
    const spentOn = (id: string) => flow.spentByCategory[id] ?? 0
    const subsOf = (id: string) => spending.filter((c) => c.parentId === id)
    const mains = spending.filter((c) => c.parentId === null)
    const show = (czkMinor: number) => display.inMonth(czkMinor, month)
    const shownOf = (use: BudgetUse): ShownBudget => {
      const budget = show(use.budgetCzk)
      const spent = show(use.spentCzk)
      return { ...use, shown: { budget, spent, left: budget - spent } }
    }
    const lookOf = ({ id, name, icon, color }: Look): Look => ({
      id,
      name,
      icon,
      color,
    })
    const shownTotal = total && shownOf(total)
    const taken = new Set(active.flatMap((b) => b.categoryIds))
    return {
      ...report,
      monthStart,
      currency: display.currency,
      estimated: report.estimated || display.estimatedIn(month),
      total: shownTotal,
      leftByDay: shownTotal
        ? spentByDay(
            report,
            cover,
            accounts,
            transactions,
            book,
            monthStart,
          ).map((spent) => shownTotal.shown.budget - show(spent))
        : [],
      other: show(otherCzk),
      budgeted: budgets.map((use) => {
        const budget = active.find((b) => b.id === use.id)!
        return {
          ...lookOf(budget),
          ...shownOf(use),
          categoryIds: budget.categoryIds,
          covers: spending
            .filter((c) => budget.categoryIds.includes(c.id))
            .map((c) => ({
              name: c.name,
              without: subsOf(c.id)
                .filter((sub) => cover(sub.id) !== use.id)
                .map((sub) => sub.name),
            })),
        }
      }),
      others: mains
        .filter((c) => !cover(c.id))
        .map((c) => {
          const group = [c, ...subsOf(c.id)]
          const outside = group.filter((one) => !cover(one.id))
          return {
            ...lookOf(c),
            archived: c.archived,
            spent: show(outside.reduce((sum, one) => sum + spentOn(one.id), 0)),
            partly: outside.length < group.length,
          }
        })
        .filter((c) => !c.archived || c.spent > 0)
        .sort((a, b) => b.spent - a.spent),
      choices: mains
        .flatMap((c) => [c, ...subsOf(c.id)])
        .filter((c) => !c.archived || taken.has(c.id))
        .map((c) => ({
          ...lookOf(c),
          fullName: c.fullName,
          parentId: c.parentId,
          archived: c.archived,
        })),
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
  /** Its own name, without its main category's: a row has room for little more. */
  categoryName: string | null
  categoryIcon: IconName | null
  categoryColor: ColorName | null
  everyMonths: number
  /** An archived account or category takes no entries, so nothing can be confirmed. */
  archived: boolean
}

export type RecurringOccurrence = RecurringLook &
  Omit<Occurrence, 'transactionId'> & {
    /** In the currency totals are shown in, when the payment is in another one. */
    converted: Converted | null
  }

export type RecurringPayment = RecurringLook & {
  id: string
  accountId: string
  categoryId: string | null
  toAccountId: string | null
  /** The first month not decided yet: what editing changes from. */
  nextOn: string
  /** When a due one is confirmed by itself, such as `12:00`; null when it waits for a tap. */
  automaticAt: string | null
  /** `nextOn` has come, and only a tap confirms it. */
  waiting: boolean
}

export type RecurringData = {
  today: string
  /** Calendar months the calendar can show; the grid is never the user's own month (ADR 0010). */
  months: string[]
  occurrences: RecurringOccurrence[]
  /** Each month's sums, in the currency shown. */
  currency: Currency
  totals: Record<
    string,
    { out: number; income: number; estimated: boolean; missingRate: boolean }
  >
  /** Those that go on, the next due first. */
  payments: RecurringPayment[]
  /** Whether there ever was one, ended ones too. */
  any: boolean
}

/** The calendar, what waits for a confirmation, and the payments themselves. */
export const recurringOverview = cache(
  async (userId: string): Promise<RecurringData> => {
    const { compareNames, t } = await getWords()
    const db = getDb()
    const { today, time } = nowInPrague()
    const current = today.slice(0, 7)
    const to = addMonths(current, 12)
    const [
      accounts,
      deleted,
      categories,
      transactions,
      book,
      payments,
      decisions,
      display,
    ] = await Promise.all([
      accountsOf(userId),
      listDeletedAccounts(db, userId),
      categoriesOf(userId),
      transactionsOf(userId),
      rateBook(),
      listRecurring(db, userId),
      afterAutomatic(userId, () => listRecurringMonths(db, userId)),
      displayOf(userId),
    ])
    // A month confirmed by a transfer may have lost one of its accounts since (ADR 0018).
    const accountById = new Map([...accounts, ...deleted].map((a) => [a.id, a]))
    const nameOf = (a: (typeof accounts)[number]) =>
      a.deleted ? t.accounts.deletedAccount : a.name
    const categoryById = new Map(categories.map((c) => [c.id, c]))
    const transactionById = new Map(transactions.map((t) => [t.id, t]))
    const paymentById = new Map(payments.map((p) => [p.id, p]))
    const transactionIds = new Set(transactionById.keys())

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
        accountName: nameOf(account),
        toAccountName: target && nameOf(target),
        categoryName: category?.name ?? null,
        categoryIcon: category?.icon ?? null,
        categoryColor: category?.color ?? null,
        everyMonths: payment.everyMonths,
        archived:
          account.archived || !!target?.archived || !!category?.archived,
      }
    }

    const all = occurrencesOf(payments, decisions, transactionIds, {
      today,
      time,
      to,
    })
    const summed = all.map(({ transactionId, ...occurrence }) => {
      const recorded = transactionId ? transactionById.get(transactionId) : null
      const payment = paymentById.get(occurrence.recurringId)!
      const shown = look(recorded ?? payment, payment)
      const day = recorded?.date ?? occurrence.dueOn
      const inCzk = convertToCzk(book, shown.amountMinor, shown.currency, day)
      const converted = convertedOn(display, day, shown.currency, inCzk)
      const automaticAt = shown.archived ? null : occurrence.automaticAt
      return {
        ...inCzk,
        item: { ...shown, ...occurrence, automaticAt, converted },
      }
    })
    const occurrences: RecurringOccurrence[] = summed.map((o) => o.item)
    /** The calendar has calendar months, so they are converted by their own last day. */
    const totalsOf = (month: string) => {
      const sums = recurringTotals(
        summed
          .filter((o) => o.item.month === month)
          .map(({ czk, estimated, item: { kind, state } }) => ({
            kind,
            state,
            czk,
            estimated,
          })),
      )
      const day = month === current ? today : lastDayOf(month, CALENDAR_MONTH)
      return {
        out: display.onDay(sums.outCzk, day),
        income: display.onDay(sums.incomeCzk, day),
        estimated: sums.estimated || display.estimatedOn(day),
        missingRate: sums.missingRate,
      }
    }
    const waiting = new Set(
      occurrences
        .filter((o) => o.state === 'due' && o.automaticAt === null)
        .map((o) => `${o.recurringId}:${o.dueOn}`),
    )
    const first = occurrences[0]?.month ?? current
    const months = monthsBetween(first < current ? first : current, to)
    return {
      today,
      months,
      occurrences,
      currency: display.currency,
      totals: Object.fromEntries(
        months.map((month) => [month, totalsOf(month)]),
      ),
      payments: payments
        .filter((p) => !p.ended)
        .map((p) => {
          const nextOn = nextDueOn(p, decisions, transactionIds)
          return {
            ...look(p, p),
            id: p.id,
            accountId: p.accountId,
            categoryId: p.categoryId,
            toAccountId: p.toAccountId,
            nextOn,
            automaticAt: p.automaticAt,
            waiting: waiting.has(`${p.id}:${nextOn}`),
          }
        })
        .sort(
          (a, b) =>
            a.nextOn.localeCompare(b.nextOn) || compareNames(a.name, b.name),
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
  /** What every amount is in (ADR 0011). */
  currency: Currency
  /** Every month since the first account opened, this one last; the charts show their end. */
  months: string[]
  /** Whether there is an active account, so anything to draw. */
  hasAccounts: boolean
  /** The day of the earliest transaction; null before the first one. */
  firstEntry: string | null
  /** The user has an archived account, and whether net worth counts it (MON-68). */
  archived: { any: boolean; included: boolean }
  /** The index of the first month with an account net worth counts. */
  netWorthFrom: number
  /** Net worth every seventh day up to today, at most a year back. */
  netWorthWeeks: number[]
  /** One per month. */
  netWorth: ReturnType<typeof worthByMonth>
  /** One per month. */
  flows: {
    month: string
    spent: number
    income: number
    /** Some EUR or USD entry had no rate at all and is left out of this month's sums. */
    missingRate: boolean
  }[]
  /** Spending of every main category that has any, the largest of the year first (ADR 0015). */
  categories: (CategoryTrend & {
    /** Its subcategories, and with its own id what went straight to it; none without any. */
    parts: CategoryTrend[]
  })[]
  /** What the server computes over the last 6 or 12 months, or all of them. */
  ranges: Record<
    ChartRange,
    {
      /** This month against the average of the range's earlier months. */
      spending: {
        monthsInAverage: number
        average: number | null
        categories: (CategoryCompared & { parts: CategoryCompared[] })[]
      }
      income: number
      spent: number
      saved: number
      savedPercent: number | null
    }
  >
}

type CategoryTrend = {
  id: string
  name: string
  icon: IconName
  color: ColorName
  /** One value per month. */
  spent: number[]
}

export type CategoryCompared = {
  id: string
  name: string
  icon: IconName
  color: ColorName
  total: number
  average: number | null
  changePercent: number | null
}

/** Everything net worth is worked out from, once a request. */
const worthSource = cache(async (userId: string) => {
  const today = todayInPrague()
  const [
    accounts,
    transactions,
    values,
    book,
    { monthStart, includeArchived },
    display,
  ] = await Promise.all([
    accountsOf(userId),
    transactionsOf(userId),
    monthValuesOf(userId),
    rateBook(),
    settingsOf(userId),
    displayOf(userId),
  ])
  const current = monthOf(today, monthStart)
  const firstDay = accounts.reduce<string | null>(
    (first, a) => (first === null || a.openedOn < first ? a.openedOn : first),
    null,
  )
  const firstOpened = firstDay && monthOf(firstDay, monthStart)
  const from = firstOpened && firstOpened < current ? firstOpened : current
  const series = computeMonthEndBalances(accounts, transactions, values, book, {
    from,
    to: current,
    today,
    monthStart,
  })
  return {
    today,
    monthStart,
    includeArchived,
    accounts,
    transactions,
    book,
    display,
    current,
    /** Every month since the first account opened. */
    months: monthsBetween(from, current),
    /** The accounts net worth counts, with all those months. */
    counted: countedAccounts(series, includeArchived),
  }
})

export type WorthData = {
  today: string
  /** The first day with an account net worth counts. */
  first: string
  currency: Currency
  /** A graph for each named period; null where there is not that much history. */
  graphs: Record<WorthPeriod, WorthGraph | null>
  /** Whether there is a whole period of history, not only a part of it. */
  whole: Record<WorthPeriod, boolean>
  accounts: Record<string, { name: string; color: ColorName }>
}

/** Grafy's net worth card, or null while net worth counts no account. */
export async function worthOverview(userId: string): Promise<WorthData | null> {
  const { today, monthStart, transactions, book, display, counted } =
    await worthSource(userId)
  const first = firstWorthDay(counted, today)
  if (first === null) return null
  const periods = worthPeriods(first, today)
  const graph = (period: WorthPeriod) =>
    worthGraph(
      counted,
      transactions,
      { from: periods[period].from, to: today, today, monthStart },
      book,
      display,
    )
  return {
    today,
    first,
    currency: display.currency,
    graphs: {
      // The card opens on three months however little there is, and a month is part of them.
      1: graph('1'),
      3: graph('3'),
      6: periods[6].whole ? graph('6') : null,
      12: periods[12].whole ? graph('12') : null,
      all: graph('all'),
    },
    whole: {
      1: periods[1].whole,
      3: periods[3].whole,
      6: periods[6].whole,
      12: periods[12].whole,
      all: true,
    },
    accounts: Object.fromEntries(
      counted.map(({ account: { id, name, color } }) => [id, { name, color }]),
    ),
  }
}

/** The same card's graph between two chosen days. */
export async function worthBetween(userId: string, from: string, to: string) {
  const { today, monthStart, transactions, book, display, counted } =
    await worthSource(userId)
  return worthGraph(
    counted,
    transactions,
    { from, to, today, monthStart },
    book,
    display,
  )
}

export async function insightsData(userId: string): Promise<InsightsData> {
  const { compareNames } = await getWords()
  const [
    {
      today,
      monthStart,
      includeArchived,
      accounts,
      transactions,
      book,
      display,
      current,
      months,
      counted,
    },
    categories,
  ] = await Promise.all([worthSource(userId), categoriesOf(userId)])
  // Hiding an old account can leave the first months without any.
  const since = counted
    .map((one) => monthOf(one.account.openedOn, monthStart))
    .reduce((first, m) => (m < first ? m : first), current)
  const netWorthFrom = Math.max(months.indexOf(since), 0)
  const netWorth = worthByMonth(
    counted,
    months,
    { today, monthStart },
    book,
    display,
  )
  const mainOf = mainCategoryOf(categories)
  const shownIn = (month: string, sums: Record<string, number>) =>
    Object.fromEntries(
      Object.entries(sums).map(([id, czkMinor]) => [
        id,
        display.inMonth(czkMinor, month),
      ]),
    )
  const flows = computeMonthlyFlows(
    accounts,
    transactions,
    book,
    months,
    monthStart,
  ).map((f) => ({
    month: f.month,
    spent: display.inMonth(f.spentCzk, f.month),
    income: display.inMonth(f.incomeCzk, f.month),
    byCategory: shownIn(f.month, f.spentByCategory),
    byMain: shownIn(f.month, sumByMain(f.spentByCategory, mainOf)),
    missingRate: f.missingRate,
  }))
  const categoryById = new Map(categories.map((c) => [c.id, c]))
  const look = (id: string) => ({
    id,
    name: categoryById.get(id)?.name ?? '',
    icon: categoryById.get(id)?.icon ?? 'tag',
    color: categoryById.get(id)?.color ?? 'sage',
  })
  const compared = (c: CategorySpending): CategoryCompared => ({
    ...look(c.categoryId),
    total: c.total,
    average: c.average,
    changePercent: c.changePercent,
  })
  const rangeOf = (span: number) => {
    const report = computeSpending(accounts, transactions, book, {
      month: current,
      previousMonths: span - 1,
      monthStart,
      show: display.inMonth,
      mainOf,
    })
    const totals = flowTotals(flows.slice(-span))
    return {
      spending: {
        monthsInAverage: report.monthsInAverage,
        average: report.average,
        categories: report.categories.map((c) => ({
          ...compared(c),
          parts: (c.parts ?? []).map(compared),
        })),
      },
      income: totals.income,
      spent: totals.spent,
      saved: totals.saved,
      savedPercent: totals.savedPercent,
    }
  }
  const sum = (amounts: number[]) => amounts.reduce((a, b) => a + b, 0)
  const largestOfYear = (a: CategoryTrend, b: CategoryTrend) =>
    sum(b.spent.slice(-12)) - sum(a.spent.slice(-12)) ||
    compareNames(a.name, b.name)
  const spentIds = new Set(flows.flatMap((f) => Object.keys(f.byCategory)))
  return {
    today,
    monthStart,
    currency: display.currency,
    months,
    hasAccounts: accounts.some((a) => !a.archived),
    firstEntry: transactions.reduce<string | null>(
      (first, t) => (first === null || t.date < first ? t.date : first),
      null,
    ),
    archived: {
      any: accounts.some((a) => a.archived),
      included: includeArchived,
    },
    netWorthFrom,
    netWorthWeeks: netWorthByWeek(
      counted,
      transactions,
      { today, monthStart },
      book,
      display,
    ),
    netWorth,
    flows: flows.map(({ month, spent, income, missingRate }) => ({
      month,
      spent,
      income,
      missingRate,
    })),
    categories: [...Map.groupBy(spentIds, mainOf)]
      .map(([main, ids]) => ({
        ...look(main),
        spent: flows.map((f) => f.byMain[main] ?? 0),
        parts: ids.some((id) => id !== main)
          ? ids
              .map((id) => ({
                ...look(id),
                spent: flows.map((f) => f.byCategory[id] ?? 0),
              }))
              .sort(largestOfYear)
          : [],
      }))
      .sort(largestOfYear),
    ranges: { 6: rangeOf(6), 12: rangeOf(12), all: rangeOf(months.length) },
  }
}

// ---- Forecasts (R-36) ----

export type ForecastView = Look &
  ShownForecast & {
    /** The followed category, with its main one's name. */
    category: string
    comparedWith: string
    /** What the form starts from; the cost is the current round's, in CZK. */
    saved: Pick<Forecast, 'categoryId' | 'startsOn' | 'months' | 'repeats'> & {
      costMinor: number
    }
    /** The finished rounds before the one shown, the newest first. */
    past: Pick<
      ShownForecast,
      'round' | 'state' | 'figure' | 'estimated' | 'missingRate'
    >[]
    /** The first day of the next round, or null when this is the last one. */
    nextFrom: Day | null
    purchases: {
      count: number
      /** How many more like these fit under the cost; null without any to go by. */
      more: number | null
      /** The three newest, each in its account's currency. */
      latest: {
        id: string
        what: string
        date: Day
        amountMinor: number
        currency: Currency
      }[]
    }
  }

/** Every forecast in its current round, for Plán: the running ones first. */
export async function forecastsOverview(userId: string) {
  const today = todayInPrague()
  const [forecasts, accounts, categories, transactions, book, display] =
    await Promise.all([
      listForecasts(getDb(), userId),
      accountsOf(userId),
      categoriesOf(userId),
      transactionsOf(userId),
      rateBook(),
      displayOf(userId),
    ])
  const views = forecasts.map((forecast): ForecastView => {
    const rounds = roundsOf(forecast, today)
    const round = rounds.at(-1)!
    const category = categories.find((c) => c.id === forecast.categoryId)!
    // Only what the forecast is about, as it may have many short rounds to go through.
    const ledger = {
      accounts,
      categories,
      book,
      transactions: purchasesIn(
        category.id,
        { from: rounds[0].from, to: round.to },
        { categories, transactions },
      ),
    }
    const showRound = (one: Round) => {
      const report = computeForecast(forecast, one, today, ledger)
      // One rate for the whole round, so that its amounts can be compared: the last day's, or today's.
      const day = one.to < today ? one.to : today
      return {
        ...showForecast(report, (czk) => display.onDay(czk, day)),
        costCzk: report.costCzk,
        estimated: report.estimated || display.estimatedOn(day),
      }
    }
    const { costCzk, ...shown } = showRound(round)
    const bought =
      shown.day === 0 ? [] : purchasesIn(category.id, round, ledger)
    return {
      ...shown,
      saved: {
        categoryId: category.id,
        startsOn: forecast.startsOn,
        months: forecast.months,
        repeats: forecast.repeats,
        costMinor: costCzk,
      },
      past: rounds
        .slice(0, -1)
        .reverse()
        .map((one) => {
          const { round, state, figure, estimated, missingRate } =
            showRound(one)
          return { round, state, figure, estimated, missingRate }
        }),
      id: forecast.id,
      name: forecast.name,
      icon: category.icon,
      color: category.color,
      category: category.fullName,
      comparedWith: forecast.comparedWith,
      nextFrom: forecast.repeats ? addDays(round.to, 1) : null,
      purchases: {
        count: bought.length,
        more: moreLikeThese(shown, bought.length),
        latest: bought
          .toSorted(newestFirst)
          .slice(0, 3)
          .map((tx) => ({
            id: tx.id,
            what:
              tx.what?.trim() ||
              categories.find((c) => c.id === tx.categoryId)!.name,
            date: tx.date,
            amountMinor: tx.amountMinor,
            currency: accounts.find((a) => a.id === tx.accountId)!.currency,
          })),
      },
    }
  })
  const expenses = categories.filter((c) => c.kind === 'expense')
  const followed = new Set(forecasts.map((f) => f.categoryId))
  return {
    currency: display.currency,
    /** What a forecast can follow, subcategories after their main one; archived ones only if one does. */
    choices: expenses
      .filter((c) => c.parentId === null)
      .flatMap((c) => [c, ...expenses.filter((s) => s.parentId === c.id)])
      .filter((c) => !c.archived || followed.has(c.id))
      .map(({ id, fullName, archived }) => ({ id, fullName, archived })),
    forecasts: views.toSorted(
      (a, b) => Number(a.finished) - Number(b.finished),
    ),
  }
}

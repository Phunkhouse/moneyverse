// Building blocks for the development seed: readable ids, repeatable "random" numbers and typed
// inserts. Transactions go through the app's own createTransaction, so the seed obeys its rules.
import { createHash } from 'node:crypto'
import { eq, sql } from 'drizzle-orm'
import sharp from 'sharp'
import type { Db } from '../src/server/db/client.ts'
import type { Language, NumberFormat } from '../src/server/language.ts'
import {
  category,
  moneyAccount,
  moneyTransaction,
  monthValue,
  recurring,
  recurringMonth,
} from '../src/server/db/schema.ts'
import { saveAccountOrder } from '../src/server/money/account-order.ts'
import { writeBudget } from '../src/server/money/budgets.ts'
import { deleteAccount } from '../src/server/money/delete-account.ts'
import {
  checkForecast,
  writeForecast,
  type Forecast,
} from '../src/server/money/forecasts.ts'
import {
  createTransaction,
  nameKey,
  setDisplayCurrency,
  setIncludeArchived,
  setLanguage,
  setMonthStart,
  setNumberFormat,
  setRemindersClosedFor,
  type NewAccount,
  type TransactionInput,
} from '../src/server/money/ledger.ts'
import { preparePicture, setPicture } from '../src/server/money/pictures.ts'
import { createRecurring, dueDayIn } from '../src/server/money/recurring.ts'
import {
  DEFAULT_CATEGORY_ICON,
  defaultAccountLook,
  type ColorName,
  type IconName,
  type CategoryKind,
  type Day,
  type Month,
  type MonthStart,
  type Currency,
} from '../src/server/money/types.ts'

/** The app needs UUIDs, the seed readable names: the same name always gives the same UUID. */
export function uid(scenario: string): string {
  const hex = createHash('sha256').update(`seed:${scenario}`).digest('hex')
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `8${hex.slice(13, 16)}`,
    `8${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join('-')
}

/** Repeatable numbers from 0 to 1 (mulberry32), so every reset gives the same amounts. */
export function numbers(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Without an icon and colour: the defaults of the type, as when none is chosen. */
export type SeedAccount = Required<
  Omit<NewAccount, 'icon' | 'color' | 'valueReminder' | 'everyday'>
> &
  Pick<NewAccount, 'icon' | 'color' | 'valueReminder' | 'everyday'> & {
    key: string
    /** Its own picture (R-29), drawn here as an SVG. */
    picture?: string
    /** The website that picture came from; none was asked. */
    pictureWebsite?: string
    archived?: boolean
    /** Archived, then deleted: only its transfers with other accounts are left (ADR 0018). */
    deleted?: boolean
  }
export type SeedCategory = {
  key: string
  kind: CategoryKind
  name: string
  /** Left out: the default of the kind, as when none is chosen. */
  icon?: IconName
  /** Left out: its main category's, or its icon's (ADR 0019). */
  color?: ColorName
  /** The key of its main category (ADR 0014). */
  parent?: string
  archived?: boolean
}
export type SeedTransaction = { key: string; input: TransactionInput }
export type SeedValue = { account: string; month: Month; valueMinor: number }

export type SeedBudget = {
  key: string
  name: string
  icon: IconName
  color: ColorName
  /** The keys of what it covers. */
  categories: string[]
  /** From each month on; 0 ends it. */
  amounts: { validFrom: Month; amountMinor: number }[]
}

/** `category` is the key of what it follows. */
export type SeedForecast = Omit<Forecast, 'id' | 'categoryId' | 'stoppedOn'> & {
  /** Left out: it was not stopped in a later round. */
  stoppedOn?: Day
  key: string
  category: string
}

/** `entry.date` is the first day it is due, `entry.what` the name. */
export type SeedRecurring = {
  key: string
  entry: TransactionInput
  everyMonths?: number
  /** Confirmed by itself at this time, for the days from `from` on. */
  automatic?: { at: string; from: Day }
  ended?: boolean
  /** Months confirmed by a transaction of the ledger, by its key, or skipped (null). */
  months?: Record<Month, string | null>
}

export type SeedLedger = {
  accounts: SeedAccount[]
  categories: SeedCategory[]
  transactions: SeedTransaction[]
  values: SeedValue[]
  budgets?: SeedBudget[]
  forecasts?: SeedForecast[]
  recurring?: SeedRecurring[]
  /** Left out: the calendar month (R-31). */
  monthStart?: MonthStart
  /** Left out: crowns (R-23). */
  displayCurrency?: Currency
  language?: Language
  /** Left out: a space between thousands (MON-112). */
  numberFormat?: NumberFormat
  /** The month whose values reminder was closed (R-9). */
  remindersClosedFor?: Month
  /** Left out: archived accounts are not in net worth (MON-68). */
  includeArchived?: boolean
  /** The keys of accounts in the user's own order (MON-72); left out: none. */
  accountOrder?: string[]
  overviewOrder?: string[]
}

/** Writes one persona's ledger. Archiving comes last: archived rows take no new entries. */
export async function writeLedger(db: Db, userId: string, ledger: SeedLedger) {
  if (ledger.accounts.length > 0) {
    await db.insert(moneyAccount).values(
      ledger.accounts.map((a) => ({
        id: uid(a.key),
        userId,
        name: a.name,
        type: a.type,
        currency: a.currency,
        openingBalanceMinor: a.openingBalanceMinor,
        openedOn: a.openedOn,
        ...defaultAccountLook(a.type, a.currency),
        ...(a.icon && { icon: a.icon }),
        ...(a.color && { color: a.color }),
        ...(a.valueReminder && { valueReminder: a.valueReminder }),
        everyday: a.everyday,
      })),
    )
  }
  for (const { key, picture, pictureWebsite } of ledger.accounts) {
    if (!picture) continue
    const drawn = await sharp(Buffer.from(picture)).png().toBuffer()
    await setPicture(
      db,
      userId,
      uid(key),
      await preparePicture(drawn, { website: pictureWebsite }),
    )
  }
  if (ledger.categories.length > 0) {
    await db.insert(category).values(
      ledger.categories.map((c) => ({
        id: uid(c.key),
        userId,
        kind: c.kind,
        name: c.name,
        nameKey: nameKey(c.name),
        icon: c.icon ?? DEFAULT_CATEGORY_ICON[c.kind],
        color: c.color,
        parentId: c.parent ? uid(c.parent) : null,
      })),
    )
  }
  const inOrder = ledger.transactions
    .slice()
    .sort((a, b) =>
      a.input.date < b.input.date ? -1 : a.input.date > b.input.date ? 1 : 0,
    )
  for (const { key, input } of inOrder) {
    await createTransaction(db, userId, uid(key), input)
  }
  // As if each entry was saved on its own day, in this order: quick add pre-fills the account
  // saved last. The row number keeps the order within a day.
  await db.run(
    sql`update ${moneyTransaction} set created_at = unixepoch(date) * 1000 + rowid, updated_at = unixepoch(date) * 1000 + rowid where user_id = ${userId}`,
  )
  if (ledger.values.length > 0) {
    await db.insert(monthValue).values(
      ledger.values.map((v) => ({
        id: uid(`${v.account}:${v.month}`),
        userId,
        accountId: uid(v.account),
        month: v.month,
        valueMinor: v.valueMinor,
      })),
    )
  }
  for (const { key, categories, ...budget } of ledger.budgets ?? [])
    await writeBudget(db, userId, {
      ...budget,
      id: uid(key),
      categoryIds: categories.map(uid),
    })
  for (const { key, category, ...forecast } of ledger.forecasts ?? [])
    await writeForecast(
      db,
      userId,
      checkForecast({
        stoppedOn: null,
        ...forecast,
        id: uid(key),
        categoryId: uid(category),
      }),
    )
  for (const r of ledger.recurring ?? []) {
    const id = uid(r.key)
    const everyMonths = r.everyMonths ?? 1
    await createRecurring(db, userId, id, {
      entry: r.entry,
      everyMonths,
      automatic: r.automatic,
    })
    if (r.ended)
      await db
        .update(recurring)
        .set({ ended: true })
        .where(eq(recurring.id, id))
    const months = Object.entries(r.months ?? {}).map(([month, tx]) => ({
      recurringId: id,
      userId,
      month,
      dueOn: dueDayIn({ startsOn: r.entry.date, everyMonths }, month)!,
      transactionId: tx === null ? null : uid(tx),
    }))
    if (months.length > 0) await db.insert(recurringMonth).values(months)
  }
  if (ledger.monthStart !== undefined)
    await setMonthStart(db, userId, ledger.monthStart)
  if (ledger.displayCurrency !== undefined)
    await setDisplayCurrency(db, userId, ledger.displayCurrency)
  if (ledger.language !== undefined)
    await setLanguage(db, userId, ledger.language)
  if (ledger.numberFormat !== undefined)
    await setNumberFormat(db, userId, ledger.numberFormat)
  if (ledger.remindersClosedFor !== undefined)
    await setRemindersClosedFor(db, userId, ledger.remindersClosedFor)
  if (ledger.includeArchived !== undefined)
    await setIncludeArchived(db, userId, ledger.includeArchived)
  if (ledger.accountOrder)
    await saveAccountOrder(db, userId, 'accounts', ledger.accountOrder.map(uid))
  if (ledger.overviewOrder)
    await saveAccountOrder(
      db,
      userId,
      'overview',
      ledger.overviewOrder.map(uid),
    )
  for (const a of ledger.accounts.filter((x) => x.archived || x.deleted)) {
    await db.run(
      sql`update ${moneyAccount} set archived = 1 where id = ${uid(a.key)}`,
    )
  }
  for (const a of ledger.accounts.filter((x) => x.deleted))
    await deleteAccount(db, userId, uid(a.key), a.name)
  for (const c of ledger.categories.filter((x) => x.archived)) {
    await db.run(
      sql`update ${category} set archived = 1 where id = ${uid(c.key)}`,
    )
  }
}

type Entry = { what?: string; note?: string }

export const expense = (
  key: string,
  date: Day,
  account: string,
  cat: string,
  amountMinor: number,
  extra: Entry = {},
): SeedTransaction => ({
  key,
  input: {
    kind: 'expense',
    date,
    accountId: uid(account),
    categoryId: uid(cat),
    amountMinor,
    ...extra,
  },
})

export const income = (
  key: string,
  date: Day,
  account: string,
  cat: string,
  amountMinor: number,
  extra: Entry = {},
): SeedTransaction => ({
  key,
  input: {
    kind: 'income',
    date,
    accountId: uid(account),
    categoryId: uid(cat),
    amountMinor,
    ...extra,
  },
})

export const transfer = (
  key: string,
  date: Day,
  from: string,
  to: string,
  amountMinor: number,
  extra: Entry & { toAmountMinor?: number } = {},
): SeedTransaction => ({
  key,
  input: {
    kind: 'transfer',
    date,
    accountId: uid(from),
    toAccountId: uid(to),
    amountMinor,
    ...extra,
  },
})

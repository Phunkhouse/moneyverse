// Export and re-import of a user's whole ledger (R-18, AC-13). The file is JSON with a format name
// and version, amounts in minor units with their currency, and no user ids, sessions or rates:
// it is the user's own data and nothing else. Import goes into an empty ledger only, all or
// nothing, with fresh ids and every row checked by the same ledger rules as the screens.
import { and, eq, inArray } from 'drizzle-orm'
import type { Db } from '../db/client.ts'
import {
  isLanguage,
  isNumberFormat,
  type Language,
  type NumberFormat,
} from '../language.ts'
import {
  category,
  moneyAccount,
  moneyTransaction,
  monthValue,
  recurringMonth,
} from '../db/schema.ts'
import {
  convertCategoryBudgets,
  listBudgets,
  writeBudget,
  type Budget,
  type CategoryBudgetRow,
} from './budgets.ts'
import { addDays, isDay, isMonth, isMonthStart, isTime } from './calendar.ts'
import { emptied } from './delete-account.ts'
import {
  checkForecast,
  listForecasts,
  writeForecast,
  type Forecast,
} from './forecasts.ts'
import {
  assertName,
  createAccount,
  createCategory,
  dropDeletedAccounts,
  getSettings,
  listAccounts,
  listCategories,
  listDeletedAccounts,
  listMonthValues,
  listTransactions,
  optionalText,
  setDisplayCurrency,
  setIncludeArchived,
  setLanguage,
  setMonthStart,
  setNumberFormat,
  setRemindersClosedFor,
} from './ledger.ts'
import {
  listPictures,
  preparePicture,
  setPicture,
  type Picture,
} from './pictures.ts'
import {
  createRecurring,
  isEveryMonths,
  listRecurring,
  listRecurringMonths,
  setRecurringEnded,
} from './recurring.ts'
import {
  COLORS,
  ICON_COLORS,
  ICONS,
  ACCOUNT_TYPES,
  CURRENCIES,
  DEFAULT_CATEGORY_ICON,
  MoneyError,
  defaultAccountLook,
  type ColorName,
  type IconName,
  type AccountType,
  type Currency,
  type Month,
  type MonthStart,
  VALUE_REMINDERS,
  type ValueReminder,
} from './types.ts'

export const FILE_FORMAT = 'moneyverse-export'
// Icons, colours, account pictures, value reminders, the month's start, budgets, recurring payments,
// deleted accounts, the order of accounts, the everyday setting, the closed reminder, forecasts and automatic confirmation came later without a new version: a file without them still imports, and an app that does not know them ignores them.
export const FILE_VERSION = 1

export type ExportFile = {
  format: typeof FILE_FORMAT
  version: typeof FILE_VERSION
  exportedAt: string
  accounts: {
    id: string
    name: string
    type: AccountType
    currency: Currency
    openingBalanceMinor: number
    openedOn: string
    icon: IconName
    color: ColorName
    valueReminder: ValueReminder
    /** Its own picture as base64, and the website it came from (ADR 0013); left out without one. */
    picture?: { image: string; website: string | null }
    /** The user's own order (MON-72); left out without one. */
    position?: number
    overviewPosition?: number
    /** In the everyday balance or not, when chosen (ADR 0020); left out when it follows the type. */
    everyday?: boolean
    archived: boolean
    /** Emptied, kept only for transfers with other accounts (ADR 0018); left out otherwise. */
    deleted?: true
  }[]
  categories: {
    id: string
    kind: 'expense' | 'income'
    name: string
    icon: IconName
    /** Its own colour; null for its main category's, or its icon's (ADR 0019). */
    color: ColorName | null
    /** The main category of a subcategory (ADR 0014); left out for a main one. */
    parentId?: string
    /** Its own state, whatever its main category's is. */
    archived: boolean
  }[]
  transactions: {
    id: string
    kind: 'expense' | 'income' | 'transfer'
    date: string
    accountId: string
    amountMinor: number
    categoryId: string | null
    toAccountId: string | null
    toAmountMinor: number | null
    what: string | null
    note: string | null
  }[]
  monthValues: { accountId: string; month: string; valueMinor: number }[]
  /** The day the month starts on (ADR 0008); the months of `monthValues` are named by it. */
  monthStart?: MonthStart
  /** What totals are shown in (ADR 0011); every amount here stays in its account's currency. */
  displayCurrency?: Currency
  /** The interface's language, if the user chose one (ADR 0016). */
  language?: Language
  /** What English writes between thousands, if the user chose it (MON-112). */
  numberFormat?: NumberFormat
  /** Net worth and its charts count archived accounts too (MON-68). */
  includeArchived?: boolean
  /** The month whose values reminder the user closed (R-9); left out when none is. */
  remindersClosedFor?: Month
  /** Amounts in CZK, each from its month until the budget's next one; 0 ends it (ADR 0021). */
  customBudgets?: Omit<Budget, 'id'>[]
  /** Only in files from before ADR 0021: a budget per category, converted by the import. */
  budgets?: CategoryBudgetRow[]
  /** What a category's spending is compared with, each cost for the rounds from its day (ADR 0024). */
  forecasts?: (Omit<Forecast, 'id' | 'stoppedOn'> & {
    stoppedOn?: string | null
  })[]
  /** Payments that repeat, with the months confirmed (a transaction) or skipped (ADR 0010). */
  recurring?: {
    id: string
    name: string
    kind: 'expense' | 'income' | 'transfer'
    accountId: string
    amountMinor: number
    categoryId: string | null
    toAccountId: string | null
    toAmountMinor: number | null
    everyMonths: number
    startsOn: string
    /** Confirmed by itself at this time, for the days from the other on; missing when it waits. */
    automaticAt?: string
    automaticFrom?: string
    ended: boolean
    months: { month: string; dueOn: string; transactionId: string | null }[]
  }[]
}

/** Everything the user owns, as a file they can keep and import again. */
export async function exportLedger(
  db: Db,
  userId: string,
  now = new Date(),
): Promise<ExportFile> {
  const [
    accounts,
    categories,
    transactions,
    values,
    settings,
    budgets,
    forecasts,
    recurring,
    decisions,
    pictures,
    deletedAccounts,
  ] = await Promise.all([
    listAccounts(db, userId),
    listCategories(db, userId),
    listTransactions(db, userId),
    listMonthValues(db, userId),
    getSettings(db, userId),
    listBudgets(db, userId),
    listForecasts(db, userId),
    listRecurring(db, userId),
    listRecurringMonths(db, userId),
    listPictures(db, userId),
    listDeletedAccounts(db, userId),
  ])
  const pictureOf = new Map(pictures.map((p) => [p.accountId, p]))
  const saved = new Set(transactions.map((t) => t.id))
  const byDate = <T extends { createdAt: Date }>(a: T, b: T) =>
    a.createdAt.getTime() - b.createdAt.getTime()
  return {
    format: FILE_FORMAT,
    version: FILE_VERSION,
    exportedAt: now.toISOString(),
    accounts: [...accounts.sort(byDate), ...deletedAccounts].map((a) => {
      const picture = pictureOf.get(a.id)
      return {
        id: a.id,
        name: a.name,
        type: a.type,
        currency: a.currency,
        openingBalanceMinor: a.openingBalanceMinor,
        openedOn: a.openedOn,
        icon: a.icon,
        color: a.color,
        valueReminder: a.valueReminder,
        ...(picture && {
          picture: {
            image: picture.data.toString('base64'),
            website: picture.website,
          },
        }),
        ...(a.position !== null && { position: a.position }),
        ...(a.overviewPosition !== null && {
          overviewPosition: a.overviewPosition,
        }),
        ...(a.everyday !== null && { everyday: a.everyday }),
        archived: a.archived,
        ...(a.deleted && { deleted: true }),
      }
    }),
    categories: categories.sort(byDate).map((c) => ({
      id: c.id,
      kind: c.kind,
      name: c.name,
      icon: c.icon,
      color: c.ownColor,
      ...(c.parentId !== null && { parentId: c.parentId }),
      archived: c.ownArchived,
    })),
    transactions: transactions
      .sort((a, b) =>
        a.date === b.date ? byDate(a, b) : a.date < b.date ? -1 : 1,
      )
      .map((t) => ({
        id: t.id,
        kind: t.kind,
        date: t.date,
        accountId: t.accountId,
        amountMinor: t.amountMinor,
        categoryId: t.categoryId,
        toAccountId: t.toAccountId,
        toAmountMinor: t.toAmountMinor,
        what: t.what,
        note: t.note,
      })),
    monthValues: values
      .sort((a, b) => (a.month < b.month ? -1 : a.month > b.month ? 1 : 0))
      .map((v) => ({
        accountId: v.accountId,
        month: v.month,
        valueMinor: v.valueMinor,
      })),
    monthStart: settings.monthStart,
    displayCurrency: settings.displayCurrency,
    ...(settings.language && { language: settings.language }),
    ...(settings.numberFormat && { numberFormat: settings.numberFormat }),
    includeArchived: settings.includeArchived,
    ...(settings.remindersClosedFor && {
      remindersClosedFor: settings.remindersClosedFor,
    }),
    customBudgets: budgets.map(
      ({ name, icon, color, categoryIds, amounts }) => ({
        name,
        icon,
        color,
        categoryIds,
        amounts,
      }),
    ),
    forecasts: forecasts.map((f) => ({
      name: f.name,
      categoryId: f.categoryId,
      comparedWith: f.comparedWith,
      startsOn: f.startsOn,
      months: f.months,
      repeats: f.repeats,
      stoppedOn: f.stoppedOn,
      costs: f.costs,
    })),
    recurring: recurring.sort(byDate).map((r) => ({
      id: r.id,
      name: r.name,
      kind: r.kind,
      accountId: r.accountId,
      amountMinor: r.amountMinor,
      categoryId: r.categoryId,
      toAccountId: r.toAccountId,
      toAmountMinor: r.toAmountMinor,
      everyMonths: r.everyMonths,
      startsOn: r.startsOn,
      ...(r.automaticAt !== null &&
        r.automaticFrom !== null && {
          automaticAt: r.automaticAt,
          // A month whose transaction was deleted is not in the file, and must not be recorded again.
          automaticFrom: decisions
            .filter(
              (d) =>
                d.recurringId === r.id &&
                d.transactionId !== null &&
                !saved.has(d.transactionId),
            )
            .map((d) => addDays(d.dueOn, 1))
            .reduce((a, b) => (b > a ? b : a), r.automaticFrom),
        }),
      ended: r.ended,
      months: decisions
        .filter(
          (d) =>
            d.recurringId === r.id &&
            // Its transaction was deleted, so the month is unconfirmed again.
            (d.transactionId === null || saved.has(d.transactionId)),
        )
        .sort((a, b) => (a.month < b.month ? -1 : 1))
        .map((d) => ({
          month: d.month,
          dueOn: d.dueOn,
          transactionId: d.transactionId,
        })),
    })),
  }
}

/**
 * The file as text. Ten years of entries must fit through one request (limits.ts), so there is no
 * indentation, and an entry leaves out what it does not have; reading takes both forms.
 */
export function exportText(file: ExportFile): string {
  return JSON.stringify({
    ...file,
    transactions: file.transactions.map((t) =>
      Object.fromEntries(Object.entries(t).filter(([, v]) => v !== null)),
    ),
  })
}

// ---- Reading a file ----

const invalid = (what: string) =>
  new MoneyError('INVALID', `Not a valid export file: ${what}`)

function object(value: unknown, what: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw invalid(what)
  return value as Record<string, unknown>
}

function list(value: unknown, what: string): unknown[] {
  if (!Array.isArray(value)) throw invalid(what)
  return value
}

const str = (v: unknown, what: string) => {
  if (typeof v !== 'string') throw invalid(what)
  return v
}
const nullableStr = (v: unknown, what: string) =>
  v === null || v === undefined ? null : str(v, what)
const int = (v: unknown, what: string) => {
  if (typeof v !== 'number' || !Number.isSafeInteger(v)) throw invalid(what)
  return v
}

const place = (v: unknown, what: string) => {
  const n = int(v, what)
  if (n < 0) throw invalid(what)
  return n
}
const bool = (v: unknown, what: string) => {
  if (typeof v !== 'boolean') throw invalid(what)
  return v
}
function oneOf<T extends string>(
  v: unknown,
  options: readonly T[],
  what: string,
): T {
  if (!options.includes(v as T)) throw invalid(what)
  return v as T
}

function readPicture(value: unknown, what: string) {
  const picture = object(value, what)
  return {
    image: str(picture.image, `${what}.image`),
    website: nullableStr(picture.website, `${what}.website`),
  }
}

/**
 * Checks a file's shape and every reference in it before anything is written. Values are
 * checked again by the ledger rules during import.
 */
export function parseExportFile(text: string): ExportFile {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    throw invalid('not JSON')
  }
  const root = object(json, 'root')
  if (root.format !== FILE_FORMAT) throw invalid('format')
  if (root.version !== FILE_VERSION)
    throw invalid(`version ${String(root.version)}`)

  const accounts = list(root.accounts, 'accounts').map((raw, i) => {
    const a = object(raw, `accounts[${i}]`)
    const openedOn = str(a.openedOn, `accounts[${i}].openedOn`)
    if (!isDay(openedOn)) throw invalid(`accounts[${i}].openedOn`)
    const type = oneOf(a.type, ACCOUNT_TYPES, `accounts[${i}].type`)
    const currency = oneOf(a.currency, CURRENCIES, `accounts[${i}].currency`)
    const look = defaultAccountLook(type, currency)
    return {
      id: str(a.id, `accounts[${i}].id`),
      name: str(a.name, `accounts[${i}].name`),
      type,
      currency,
      openingBalanceMinor: int(
        a.openingBalanceMinor,
        `accounts[${i}].openingBalanceMinor`,
      ),
      openedOn,
      icon:
        a.icon === undefined
          ? look.icon
          : oneOf(a.icon, ICONS, `accounts[${i}].icon`),
      color:
        a.color === undefined
          ? look.color
          : oneOf(a.color, COLORS, `accounts[${i}].color`),
      valueReminder:
        a.valueReminder === undefined
          ? 'monthly'
          : oneOf(
              a.valueReminder,
              VALUE_REMINDERS,
              `accounts[${i}].valueReminder`,
            ),
      ...(a.position !== undefined && {
        position: place(a.position, `accounts[${i}].position`),
      }),
      ...(a.overviewPosition !== undefined && {
        overviewPosition: place(
          a.overviewPosition,
          `accounts[${i}].overviewPosition`,
        ),
      }),
      ...(a.everyday !== undefined && {
        everyday: bool(a.everyday, `accounts[${i}].everyday`),
      }),
      ...(a.picture !== undefined && {
        picture: readPicture(a.picture, `accounts[${i}].picture`),
      }),
      archived: bool(a.archived, `accounts[${i}].archived`),
      ...(a.deleted !== undefined &&
        bool(a.deleted, `accounts[${i}].deleted`) && {
          deleted: true as const,
        }),
    }
  })
  const categories = list(root.categories, 'categories').map((raw, i) => {
    const c = object(raw, `categories[${i}]`)
    const kind = oneOf(
      c.kind,
      ['expense', 'income'] as const,
      `categories[${i}].kind`,
    )
    const icon =
      c.icon === undefined
        ? DEFAULT_CATEGORY_ICON[kind]
        : oneOf(c.icon, ICONS, `categories[${i}].icon`)
    return {
      id: str(c.id, `categories[${i}].id`),
      kind,
      name: str(c.name, `categories[${i}].name`),
      icon,
      // From before colours, a subcategory had its icon's, so it keeps that one.
      color:
        c.color === undefined && c.parentId !== undefined
          ? ICON_COLORS[icon]
          : c.color == null
            ? null
            : oneOf(c.color, COLORS, `categories[${i}].color`),
      ...(c.parentId !== undefined && {
        parentId: str(c.parentId, `categories[${i}].parentId`),
      }),
      archived: bool(c.archived, `categories[${i}].archived`),
    }
  })
  const accountIds = new Set(accounts.map((a) => a.id))
  /** Only a transfer with another account may use a deleted one (ADR 0018). */
  const deletedIds = new Set(accounts.filter((a) => a.deleted).map((a) => a.id))
  const categoryIds = new Set(categories.map((c) => c.id))
  if (accountIds.size !== accounts.length) throw invalid('repeated account id')
  if (categoryIds.size !== categories.length)
    throw invalid('repeated category id')
  const mains = new Map(
    categories.filter((c) => !c.parentId).map((c) => [c.id, c.kind]),
  )
  categories.forEach((c, i) => {
    if (c.parentId !== undefined && mains.get(c.parentId) !== c.kind)
      throw invalid(`categories[${i}].parentId`)
  })

  const transactions = list(root.transactions, 'transactions').map((raw, i) => {
    const t = object(raw, `transactions[${i}]`)
    const where = `transactions[${i}]`
    const date = str(t.date, `${where}.date`)
    if (!isDay(date)) throw invalid(`${where}.date`)
    const accountId = str(t.accountId, `${where}.accountId`)
    const categoryId = nullableStr(t.categoryId, `${where}.categoryId`)
    const toAccountId = nullableStr(t.toAccountId, `${where}.toAccountId`)
    if (!accountIds.has(accountId)) throw invalid(`${where}.accountId`)
    if (categoryId !== null && !categoryIds.has(categoryId))
      throw invalid(`${where}.categoryId`)
    if (toAccountId !== null && !accountIds.has(toAccountId))
      throw invalid(`${where}.toAccountId`)
    const kind = oneOf(
      t.kind,
      ['expense', 'income', 'transfer'] as const,
      `${where}.kind`,
    )
    if (
      deletedIds.has(accountId) &&
      (kind !== 'transfer' || deletedIds.has(toAccountId ?? ''))
    )
      throw invalid(`${where}.accountId`)
    return {
      id: str(t.id, `${where}.id`),
      kind,
      date,
      accountId,
      amountMinor: int(t.amountMinor, `${where}.amountMinor`),
      categoryId,
      toAccountId,
      toAmountMinor:
        t.toAmountMinor === null || t.toAmountMinor === undefined
          ? null
          : int(t.toAmountMinor, `${where}.toAmountMinor`),
      what: nullableStr(t.what, `${where}.what`),
      note: nullableStr(t.note, `${where}.note`),
    }
  })
  const monthValues = list(root.monthValues, 'monthValues').map((raw, i) => {
    const v = object(raw, `monthValues[${i}]`)
    const accountId = str(v.accountId, `monthValues[${i}].accountId`)
    const month = str(v.month, `monthValues[${i}].month`)
    if (!accountIds.has(accountId) || deletedIds.has(accountId))
      throw invalid(`monthValues[${i}].accountId`)
    if (!isMonth(month)) throw invalid(`monthValues[${i}].month`)
    return {
      accountId,
      month,
      valueMinor: int(v.valueMinor, `monthValues[${i}].valueMinor`),
    }
  })
  const {
    monthStart,
    displayCurrency,
    language,
    numberFormat,
    includeArchived,
    remindersClosedFor,
  } = root
  if (monthStart !== undefined && !isMonthStart(monthStart))
    throw invalid('monthStart')
  if (
    displayCurrency !== undefined &&
    !CURRENCIES.includes(displayCurrency as Currency)
  )
    throw invalid('displayCurrency')
  if (language !== undefined && !isLanguage(language)) throw invalid('language')
  if (numberFormat !== undefined && !isNumberFormat(numberFormat))
    throw invalid('numberFormat')
  if (includeArchived !== undefined && typeof includeArchived !== 'boolean')
    throw invalid('includeArchived')
  if (remindersClosedFor !== undefined && !isMonth(remindersClosedFor))
    throw invalid('remindersClosedFor')
  const budgetCategories = new Set(
    categories.filter((c) => c.kind === 'expense').map((c) => c.id),
  )
  const seenBudgets = new Set<string>()
  const budgets =
    root.budgets === undefined
      ? undefined
      : list(root.budgets, 'budgets').map((raw, i) => {
          const where = `budgets[${i}]`
          const b = object(raw, where)
          const categoryId = str(b.categoryId, `${where}.categoryId`)
          const validFrom = str(b.validFrom, `${where}.validFrom`)
          const amountMinor = int(b.amountMinor, `${where}.amountMinor`)
          if (!budgetCategories.has(categoryId))
            throw invalid(`${where}.categoryId`)
          if (!isMonth(validFrom)) throw invalid(`${where}.validFrom`)
          if (amountMinor < 0) throw invalid(`${where}.amountMinor`)
          const key = `${categoryId}:${validFrom}`
          if (seenBudgets.has(key)) throw invalid(`${where}: repeated month`)
          seenBudgets.add(key)
          return { categoryId, validFrom, amountMinor }
        })
  const inBudget = new Set<string>()
  const customBudgets =
    root.customBudgets === undefined
      ? undefined
      : list(root.customBudgets, 'customBudgets').map((raw, i) => {
          const where = `customBudgets[${i}]`
          const b = object(raw, where)
          const categoryIds = list(b.categoryIds, `${where}.categoryIds`).map(
            (rawId) => {
              const id = str(rawId, `${where}.categoryIds`)
              if (!budgetCategories.has(id))
                throw invalid(`${where}.categoryIds`)
              if (inBudget.has(id))
                throw invalid(`${where}: category in two budgets`)
              inBudget.add(id)
              return id
            },
          )
          const months = new Set<string>()
          const amounts = list(b.amounts, `${where}.amounts`).map(
            (rawAmount) => {
              const a = object(rawAmount, `${where}.amounts`)
              const validFrom = str(a.validFrom, `${where}.validFrom`)
              const amountMinor = int(a.amountMinor, `${where}.amountMinor`)
              if (!isMonth(validFrom)) throw invalid(`${where}.validFrom`)
              if (amountMinor < 0) throw invalid(`${where}.amountMinor`)
              if (months.has(validFrom))
                throw invalid(`${where}: repeated month`)
              months.add(validFrom)
              return { validFrom, amountMinor }
            },
          )
          return {
            name: str(b.name, `${where}.name`),
            icon: oneOf(b.icon, ICONS, `${where}.icon`),
            color: oneOf(b.color, COLORS, `${where}.color`),
            categoryIds,
            amounts,
          }
        })
  const forecasts =
    root.forecasts === undefined
      ? undefined
      : list(root.forecasts, 'forecasts').map((raw, i) => {
          const where = `forecasts[${i}]`
          const f = object(raw, where)
          const day = (value: unknown, what: string) => {
            if (!isDay(value)) throw invalid(`${where}.${what}`)
            return value
          }
          const categoryId = str(f.categoryId, `${where}.categoryId`)
          if (!budgetCategories.has(categoryId))
            throw invalid(`${where}.categoryId`)
          return {
            name: str(f.name, `${where}.name`),
            categoryId,
            comparedWith: str(f.comparedWith, `${where}.comparedWith`),
            startsOn: day(f.startsOn, 'startsOn'),
            months: int(f.months, `${where}.months`),
            repeats: bool(f.repeats, `${where}.repeats`),
            stoppedOn:
              f.stoppedOn === undefined || f.stoppedOn === null
                ? null
                : day(f.stoppedOn, 'stoppedOn'),
            costs: list(f.costs, `${where}.costs`).map((rawCost) => {
              const c = object(rawCost, `${where}.costs`)
              return {
                validFrom: day(c.validFrom, 'costs.validFrom'),
                amountMinor: int(c.amountMinor, `${where}.costs.amountMinor`),
              }
            }),
          }
        })
  const transactionIds = new Set(transactions.map((t) => t.id))
  const usedTransactions = new Set<string>()
  const recurring =
    root.recurring === undefined
      ? undefined
      : list(root.recurring, 'recurring').map((raw, i) => {
          const where = `recurring[${i}]`
          const r = object(raw, where)
          const accountId = str(r.accountId, `${where}.accountId`)
          const categoryId = nullableStr(r.categoryId, `${where}.categoryId`)
          const toAccountId = nullableStr(r.toAccountId, `${where}.toAccountId`)
          const everyMonths = int(r.everyMonths, `${where}.everyMonths`)
          const startsOn = str(r.startsOn, `${where}.startsOn`)
          if (!accountIds.has(accountId) || deletedIds.has(accountId))
            throw invalid(`${where}.accountId`)
          if (categoryId !== null && !categoryIds.has(categoryId))
            throw invalid(`${where}.categoryId`)
          if (
            toAccountId !== null &&
            (!accountIds.has(toAccountId) || deletedIds.has(toAccountId))
          )
            throw invalid(`${where}.toAccountId`)
          if (!isEveryMonths(everyMonths)) throw invalid(`${where}.everyMonths`)
          if (!isDay(startsOn)) throw invalid(`${where}.startsOn`)
          const automatic =
            r.automaticAt === undefined
              ? undefined
              : {
                  automaticAt: str(r.automaticAt, `${where}.automaticAt`),
                  automaticFrom: str(r.automaticFrom, `${where}.automaticFrom`),
                }
          if (automatic && !isTime(automatic.automaticAt))
            throw invalid(`${where}.automaticAt`)
          if (automatic && !isDay(automatic.automaticFrom))
            throw invalid(`${where}.automaticFrom`)
          const seen = new Set<string>()
          const months = list(r.months, `${where}.months`).map((one, j) => {
            const at = `${where}.months[${j}]`
            const m = object(one, at)
            const month = str(m.month, `${at}.month`)
            const dueOn = str(m.dueOn, `${at}.dueOn`)
            const transactionId = nullableStr(
              m.transactionId,
              `${at}.transactionId`,
            )
            if (!isMonth(month)) throw invalid(`${at}.month`)
            if (!isDay(dueOn) || !dueOn.startsWith(month))
              throw invalid(`${at}.dueOn`)
            if (seen.has(month)) throw invalid(`${at}: repeated month`)
            seen.add(month)
            if (transactionId !== null) {
              if (!transactionIds.has(transactionId))
                throw invalid(`${at}.transactionId`)
              if (usedTransactions.has(transactionId))
                throw invalid(`${at}: repeated transaction`)
              usedTransactions.add(transactionId)
            }
            return { month, dueOn, transactionId }
          })
          return {
            id: str(r.id, `${where}.id`),
            name: str(r.name, `${where}.name`),
            kind: oneOf(
              r.kind,
              ['expense', 'income', 'transfer'] as const,
              `${where}.kind`,
            ),
            accountId,
            amountMinor: int(r.amountMinor, `${where}.amountMinor`),
            categoryId,
            toAccountId,
            toAmountMinor:
              r.toAmountMinor === null || r.toAmountMinor === undefined
                ? null
                : int(r.toAmountMinor, `${where}.toAmountMinor`),
            everyMonths,
            startsOn,
            ...automatic,
            ended: bool(r.ended, `${where}.ended`),
            months,
          }
        })
  return {
    format: FILE_FORMAT,
    version: FILE_VERSION,
    exportedAt: str(root.exportedAt, 'exportedAt'),
    accounts,
    categories,
    transactions,
    monthValues,
    ...(monthStart !== undefined && { monthStart }),
    ...(displayCurrency !== undefined && {
      displayCurrency: displayCurrency as Currency,
    }),
    ...(language !== undefined && { language }),
    ...(numberFormat !== undefined && { numberFormat }),
    ...(includeArchived !== undefined && { includeArchived }),
    ...(remindersClosedFor !== undefined && { remindersClosedFor }),
    ...(budgets !== undefined && { budgets }),
    ...(customBudgets !== undefined && { customBudgets }),
    ...(forecasts !== undefined && { forecasts }),
    ...(recurring !== undefined && { recurring }),
  }
}

// ---- Importing ----

export type ImportSummary = {
  accounts: number
  categories: number
  transactions: number
  monthValues: number
}

/** Thrown when the user already has data: the only reason an import is refused for state. */
export class LedgerNotEmptyError extends MoneyError {
  constructor() {
    super('CONFLICT', 'Import needs an empty ledger')
    this.name = 'LedgerNotEmptyError'
  }
}

/** Rows per insert statement: few round trips to Turso, well under SQLite's parameter limit. */
const BATCH = 1000

async function insertInBatches<T>(
  rows: T[],
  insert: (batch: T[]) => Promise<unknown>,
) {
  for (let i = 0; i < rows.length; i += BATCH)
    await insert(rows.slice(i, i + BATCH))
}

/**
 * Imports a parsed file into the user's ledger, which must be empty (no accounts, categories or
 * transactions), so an import never mixes with or doubles existing data. Everything, including
 * that check, runs in one database transaction: a second import started at the same time waits
 * and then finds the data, and any invalid row rolls everything back.
 *
 * Accounts and categories go through the ledger functions. Transactions and monthly values are
 * checked here in memory against the same rules (the database constraints check them again) and
 * written in batches, because one query per row is thousands of round trips to Turso.
 */
export async function importLedger(
  db: Db,
  userId: string,
  file: ExportFile,
): Promise<ImportSummary> {
  // Decoded before the database is locked, through the same checks as an upload.
  const pictures = new Map<string, Picture>()
  for (const { id, picture } of file.accounts)
    if (picture)
      pictures.set(
        id,
        await preparePicture(Buffer.from(picture.image, 'base64'), {
          website: picture.website,
        }),
      )
  return db.transaction(async (t) => {
    const [accounts, categories, transactions] = await Promise.all([
      listAccounts(t, userId),
      listCategories(t, userId),
      listTransactions(t, userId),
    ])
    if (accounts.length || categories.length || transactions.length) {
      throw new LedgerNotEmptyError()
    }

    // Everything is created active first: archived accounts and categories take no new
    // transactions (ADR 0005). Archiving is restored at the end.
    const accountMap = new Map<
      string,
      { id: string; currency: Currency; type: AccountType }
    >()
    for (const a of file.accounts) {
      if (a.deleted) {
        const row = { id: crypto.randomUUID(), ...emptied(a.currency) }
        await t.insert(moneyAccount).values({ userId, ...row })
        accountMap.set(a.id, { ...row, currency: a.currency })
        continue
      }
      const created = await createAccount(t, userId, {
        name: a.name,
        type: a.type,
        currency: a.currency,
        openingBalanceMinor: a.openingBalanceMinor,
        openedOn: a.openedOn,
        icon: a.icon,
        color: a.color,
        valueReminder: a.valueReminder,
        everyday: a.everyday,
      })
      const { position, overviewPosition } = a
      if (position !== undefined || overviewPosition !== undefined)
        await t
          .update(moneyAccount)
          .set({ position, overviewPosition })
          .where(
            and(
              eq(moneyAccount.id, created.id),
              eq(moneyAccount.userId, userId),
            ),
          )
      const picture = pictures.get(a.id)
      if (picture) await setPicture(t, userId, created.id, picture)
      accountMap.set(a.id, {
        id: created.id,
        currency: created.currency,
        type: created.type,
      })
    }
    const categoryMap = new Map<
      string,
      { id: string; kind: 'expense' | 'income' }
    >()
    // Main categories first, as the others point at them.
    for (const c of file.categories.toSorted(
      (a, b) => Number(!!a.parentId) - Number(!!b.parentId),
    )) {
      try {
        const created = await createCategory(t, userId, {
          kind: c.kind,
          name: c.name,
          icon: c.icon,
          color: c.color,
          parentId: c.parentId && categoryMap.get(c.parentId)!.id,
        })
        categoryMap.set(c.id, { id: created.id, kind: created.kind })
      } catch (error) {
        // Two categories whose names match ignoring case: a problem with the file, not the ledger.
        if (error instanceof MoneyError && error.code === 'CONFLICT') {
          throw new MoneyError(
            'INVALID',
            `Not a valid export file: repeated category "${c.name}"`,
          )
        }
        throw error
      }
    }

    // The file lists entries from the oldest, and those of one day are ordered by when they were saved
    // (usage.ts), so each gets its own time, all before now.
    const firstSaved = Date.now() - file.transactions.length
    const transactionRows = file.transactions.map((x, i) => {
      const where = `transactions[${i}]`
      const bad = (what: string) =>
        new MoneyError('INVALID', `${where}: ${what}`)
      if (x.amountMinor <= 0) throw bad('amountMinor must be positive')
      const from = accountMap.get(x.accountId)!
      const row = {
        id: crypto.randomUUID(),
        userId,
        kind: x.kind,
        date: x.date,
        accountId: from.id,
        amountMinor: x.amountMinor,
        what: optionalText(x.what, `${where}.what`),
        note: optionalText(x.note, `${where}.note`),
        createdAt: new Date(firstSaved + i),
      }
      if (x.kind === 'transfer') {
        if (x.categoryId !== null) throw bad('a transfer has no category')
        const to =
          x.toAccountId === null ? undefined : accountMap.get(x.toAccountId)
        if (!to) throw bad('a transfer needs a target account')
        if (to.id === from.id)
          throw bad('a transfer needs two different accounts')
        let toAmountMinor = x.amountMinor
        if (to.currency !== from.currency) {
          if (x.toAmountMinor === null || x.toAmountMinor <= 0) {
            throw bad('toAmountMinor must be positive across currencies')
          }
          toAmountMinor = x.toAmountMinor
        } else if (
          x.toAmountMinor !== null &&
          x.toAmountMinor !== x.amountMinor
        ) {
          throw bad('same-currency transfers move one amount')
        }
        return {
          ...row,
          categoryId: null,
          categoryKind: null,
          toAccountId: to.id,
          toAmountMinor,
        }
      }
      if (x.toAccountId !== null || x.toAmountMinor !== null)
        throw bad('only a transfer has a target')
      const cat =
        x.categoryId === null ? undefined : categoryMap.get(x.categoryId)
      if (!cat) throw bad('categoryId is required')
      if (cat.kind !== x.kind)
        throw bad(`an ${x.kind} needs an ${x.kind} category`)
      return {
        ...row,
        categoryId: cat.id,
        categoryKind: cat.kind,
        toAccountId: null,
        toAmountMinor: null,
      }
    })
    await insertInBatches(transactionRows, (batch) =>
      t.insert(moneyTransaction).values(batch),
    )

    const seenMonths = new Set<string>()
    const valueRows = file.monthValues.map((v, i) => {
      const account = accountMap.get(v.accountId)!
      // Any account may have them: one that was an investment earlier keeps its own (MON-69).
      const key = `${account.id}:${v.month}`
      if (seenMonths.has(key))
        throw new MoneyError('INVALID', `monthValues[${i}]: repeated month`)
      seenMonths.add(key)
      return {
        id: crypto.randomUUID(),
        userId,
        accountId: account.id,
        month: v.month,
        valueMinor: v.valueMinor,
      }
    })
    await insertInBatches(valueRows, (batch) =>
      t.insert(monthValue).values(batch),
    )

    for (const b of file.customBudgets ??
      convertCategoryBudgets(file.budgets ?? [], file.categories))
      await writeBudget(t, userId, {
        ...b,
        id: crypto.randomUUID(),
        name: assertName(b.name, 'customBudgets.name'),
        categoryIds: b.categoryIds.map((id) => categoryMap.get(id)!.id),
      })

    for (const f of file.forecasts ?? [])
      await writeForecast(
        t,
        userId,
        checkForecast({
          ...f,
          id: crypto.randomUUID(),
          categoryId: categoryMap.get(f.categoryId)!.id,
          stoppedOn: f.stoppedOn ?? null,
        }),
      )

    // Few rows, so each goes through the ledger's own rules.
    const transactionMap = new Map(
      file.transactions.map((x, i) => [x.id, transactionRows[i].id]),
    )
    const monthRows: (typeof recurringMonth.$inferInsert)[] = []
    for (const r of file.recurring ?? []) {
      const common = {
        date: r.startsOn,
        accountId: accountMap.get(r.accountId)!.id,
        amountMinor: r.amountMinor,
        what: r.name,
      }
      const created = await createRecurring(t, userId, crypto.randomUUID(), {
        everyMonths: r.everyMonths,
        automatic:
          r.automaticAt !== undefined && r.automaticFrom !== undefined
            ? { at: r.automaticAt, from: r.automaticFrom }
            : null,
        entry:
          r.kind === 'transfer'
            ? {
                ...common,
                kind: 'transfer',
                toAccountId: accountMap.get(r.toAccountId ?? '')?.id ?? '',
                toAmountMinor: r.toAmountMinor ?? undefined,
              }
            : {
                ...common,
                kind: r.kind,
                categoryId: categoryMap.get(r.categoryId ?? '')?.id ?? '',
              },
      })
      if (r.ended) await setRecurringEnded(t, userId, created.id, true)
      for (const m of r.months)
        monthRows.push({
          recurringId: created.id,
          userId,
          month: m.month,
          dueOn: m.dueOn,
          transactionId:
            m.transactionId === null
              ? null
              : transactionMap.get(m.transactionId)!,
        })
    }
    await insertInBatches(monthRows, (batch) =>
      t.insert(recurringMonth).values(batch),
    )

    // A deleted account that nothing in the file uses.
    await dropDeletedAccounts(t, userId)

    // A file from before a setting leaves the user's own as it is.
    if (file.monthStart !== undefined)
      await setMonthStart(t, userId, file.monthStart)
    if (file.displayCurrency !== undefined)
      await setDisplayCurrency(t, userId, file.displayCurrency)
    if (file.language !== undefined) await setLanguage(t, userId, file.language)
    if (file.numberFormat !== undefined)
      await setNumberFormat(t, userId, file.numberFormat)
    if (file.includeArchived !== undefined)
      await setIncludeArchived(t, userId, file.includeArchived)
    if (file.remindersClosedFor !== undefined)
      await setRemindersClosedFor(t, userId, file.remindersClosedFor)

    const archivedAccounts = file.accounts
      .filter((a) => a.archived && !a.deleted)
      .map((a) => accountMap.get(a.id)!.id)
    if (archivedAccounts.length) {
      await t
        .update(moneyAccount)
        .set({ archived: true })
        .where(
          and(
            eq(moneyAccount.userId, userId),
            inArray(moneyAccount.id, archivedAccounts),
          ),
        )
    }
    const archivedCategories = file.categories
      .filter((c) => c.archived)
      .map((c) => categoryMap.get(c.id)!.id)
    if (archivedCategories.length) {
      await t
        .update(category)
        .set({ archived: true })
        .where(
          and(
            eq(category.userId, userId),
            inArray(category.id, archivedCategories),
          ),
        )
    }
    return {
      accounts: file.accounts.filter((a) => !a.deleted).length,
      categories: file.categories.length,
      transactions: file.transactions.length,
      monthValues: file.monthValues.length,
    }
  })
}

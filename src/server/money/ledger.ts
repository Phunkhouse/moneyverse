// Writing the ledger: accounts, categories, transactions and monthly values. Every function takes
// the signed-in user's id and touches only that user's rows (A-9, AC-12). Input is validated
// here, on the server, whatever the form already checked.
import {
  and,
  between,
  count,
  eq,
  getTableColumns,
  gte,
  notExists,
  or,
  sql,
} from 'drizzle-orm'
import { alias } from 'drizzle-orm/sqlite-core'
import type { Db } from '../db/client.ts'
import {
  isLanguage,
  isNumberFormat,
  type Language,
  type NumberFormat,
} from '../language.ts'
import {
  accountPicture,
  category,
  moneyAccount,
  moneyTransaction,
  monthValue,
  userSetting,
} from '../db/schema.ts'
import { assertMinor } from './arithmetic.ts'
import { assertDay, assertMonth, assertMonthStart } from './calendar.ts'
import {
  COLORS,
  ICONS,
  ACCOUNT_TYPES,
  BASE_CURRENCY,
  CALENDAR_MONTH,
  CURRENCIES,
  DEFAULT_CATEGORY_ICON,
  MoneyError,
  VALUE_TRACKED,
  defaultAccountLook,
  categoryColor,
  fullCategoryName,
  type ColorName,
  type IconName,
  type AccountType,
  type CategoryKind,
  type Currency,
  type Day,
  type Month,
  type MonthStart,
  VALUE_REMINDERS,
  type ValueReminder,
} from './types.ts'

export type Account = typeof moneyAccount.$inferSelect
/** As `listAccounts` gives it: with the hash of its own picture, or null. */
export type ListedAccount = Account & {
  picture: string | null
  /** The website that picture came from. */
  pictureWebsite: string | null
}
export type Category = typeof category.$inferSelect
/** As `listCategories` gives it. */
export type ListedCategory = Omit<Category, 'color'> & {
  /** The colour it shows in. */
  color: ColorName
  /** The one chosen for it, or null. */
  ownColor: ColorName | null
  /** Archived itself, whatever its main category is. */
  ownArchived: boolean
  /** With its main category's name, for where it stands alone: "Jídlo · Ostatní". */
  fullName: string
}
export type Transaction = typeof moneyTransaction.$inferSelect
export type MonthValue = typeof monthValue.$inferSelect

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const MAX_NAME = 80
const MAX_TEXT = 500

export function assertId(value: unknown, field: string): string {
  if (typeof value !== 'string' || !UUID.test(value)) {
    throw new MoneyError('INVALID', `${field} must be a UUID`)
  }
  return value.toLowerCase()
}

export function assertName(value: unknown, field: string): string {
  const name = typeof value === 'string' ? value.trim() : ''
  if (!name || name.length > MAX_NAME) {
    throw new MoneyError(
      'INVALID',
      `${field} must have 1 to ${MAX_NAME} characters`,
    )
  }
  return name
}

/** How category names are compared: Czech lower case, composed form, single spaces. */
export function nameKey(name: string): string {
  return name.normalize('NFC').toLocaleLowerCase('cs-CZ').replace(/\s+/g, ' ')
}

/** Optional free text (what, note): trimmed, empty becomes null, at most 500 characters. */
export function optionalText(value: unknown, field: string): string | null {
  if (value === undefined || value === null) return null
  if (typeof value !== 'string' || value.length > MAX_TEXT) {
    throw new MoneyError(
      'INVALID',
      `${field} must be text of at most ${MAX_TEXT} characters`,
    )
  }
  return value.trim() || null
}

export function assertOneOf<T extends string>(
  value: unknown,
  options: readonly T[],
  field: string,
): T {
  if (!options.includes(value as T)) {
    throw new MoneyError(
      'INVALID',
      `${field} must be one of ${options.join(', ')}`,
    )
  }
  return value as T
}

// ---- Accounts ----

export type NewAccount = {
  name: string
  type: AccountType
  currency: Currency
  openingBalanceMinor?: number
  openedOn: Day
  /** Left out: the look of the type and currency. */
  icon?: IconName
  color?: ColorName
  /** Left out: monthly. */
  valueReminder?: ValueReminder
  /** In the everyday balance (ADR 0020). Left out or null: by its type. */
  everyday?: boolean | null
}

export async function createAccount(db: Db, userId: string, input: NewAccount) {
  const type = assertOneOf(input.type, ACCOUNT_TYPES, 'type')
  const currency = assertOneOf(input.currency, CURRENCIES, 'currency')
  const look = defaultAccountLook(type, currency)
  const [account] = await db
    .insert(moneyAccount)
    .values({
      id: crypto.randomUUID(),
      userId,
      name: assertName(input.name, 'name'),
      type,
      currency,
      openingBalanceMinor: assertMinor(
        input.openingBalanceMinor ?? 0,
        'openingBalanceMinor',
      ),
      openedOn: assertDay(input.openedOn, 'openedOn'),
      icon: assertOneOf(input.icon ?? look.icon, ICONS, 'icon'),
      color: assertOneOf(input.color ?? look.color, COLORS, 'color'),
      valueReminder: assertOneOf(
        input.valueReminder ?? 'monthly',
        VALUE_REMINDERS,
        'valueReminder',
      ),
      everyday: input.everyday ?? null,
    })
    .returning()
  return account
}

/** Name, opening balance, opening day, look, value reminder and archiving. Its type: change-type.ts; its currency never changes. */
export async function updateAccount(
  db: Db,
  userId: string,
  accountId: string,
  changes: Partial<
    Pick<
      NewAccount,
      | 'name'
      | 'openingBalanceMinor'
      | 'openedOn'
      | 'icon'
      | 'color'
      | 'valueReminder'
      | 'everyday'
    >
  > & {
    archived?: boolean
  },
) {
  const set: Partial<typeof moneyAccount.$inferInsert> = {}
  if (changes.name !== undefined) set.name = assertName(changes.name, 'name')
  if (changes.openingBalanceMinor !== undefined) {
    set.openingBalanceMinor = assertMinor(
      changes.openingBalanceMinor,
      'openingBalanceMinor',
    )
  }
  if (changes.openedOn !== undefined)
    set.openedOn = assertDay(changes.openedOn, 'openedOn')
  if (changes.icon !== undefined)
    set.icon = assertOneOf(changes.icon, ICONS, 'icon')
  if (changes.color !== undefined)
    set.color = assertOneOf(changes.color, COLORS, 'color')
  if (changes.valueReminder !== undefined)
    set.valueReminder = assertOneOf(
      changes.valueReminder,
      VALUE_REMINDERS,
      'valueReminder',
    )
  if (changes.everyday !== undefined) set.everyday = changes.everyday
  if (changes.archived !== undefined) set.archived = changes.archived === true
  if (Object.keys(set).length === 0) {
    throw new MoneyError('INVALID', 'Nothing to change')
  }
  const id = assertId(accountId, 'accountId')
  const [account] = await db
    .update(moneyAccount)
    .set(set)
    .where(
      and(
        eq(moneyAccount.id, id),
        eq(moneyAccount.userId, userId),
        eq(moneyAccount.deleted, false),
      ),
    )
    .returning()
  if (!account) throw new MoneyError('NOT_FOUND', 'Account not found')
  return account
}

/**
 * The user's accounts, each with the hash of its own picture, if it has one (R-29). In the user's
 * order, then the oldest first; it holds within a group (byGroup() in account-order.ts).
 */
export async function listAccounts(db: Db, userId: string) {
  return accountsWhere(db, userId, false)
}

/**
 * Deleted accounts that transfers with other accounts still point at (ADR 0018): emptied, with only
 * their id and currency left. For naming those transfers and for the export, never for a total or a
 * choice.
 */
export async function listDeletedAccounts(db: Db, userId: string) {
  return accountsWhere(db, userId, true)
}

async function accountsWhere(db: Db, userId: string, deleted: boolean) {
  return db
    .select({
      ...getTableColumns(moneyAccount),
      picture: accountPicture.hash,
      pictureWebsite: accountPicture.website,
    })
    .from(moneyAccount)
    .leftJoin(accountPicture, eq(accountPicture.accountId, moneyAccount.id))
    .where(
      and(eq(moneyAccount.userId, userId), eq(moneyAccount.deleted, deleted)),
    )
    .orderBy(
      sql`${moneyAccount.position} is null`,
      moneyAccount.position,
      moneyAccount.createdAt,
      sql`${moneyAccount}.rowid`,
    )
}

/** Removes the emptied rows of deleted accounts that no transfer points at any more (ADR 0018). */
export async function dropDeletedAccounts(db: Db, userId: string) {
  await db.delete(moneyAccount).where(
    and(
      eq(moneyAccount.userId, userId),
      eq(moneyAccount.deleted, true),
      notExists(
        db
          .select({ id: moneyTransaction.id })
          .from(moneyTransaction)
          .where(
            or(
              eq(moneyTransaction.accountId, moneyAccount.id),
              eq(moneyTransaction.toAccountId, moneyAccount.id),
            ),
          ),
      ),
    ),
  )
}

/** One of the user's accounts; another user's account is NOT_FOUND, like a missing one. */
export async function findAccount(db: Db, userId: string, accountId: unknown) {
  return getAccount(db, userId, accountId, 'accountId')
}

async function getAccount(
  db: Db,
  userId: string,
  accountId: unknown,
  field: string,
) {
  const id = assertId(accountId, field)
  const [account] = await db
    .select()
    .from(moneyAccount)
    .where(
      and(
        eq(moneyAccount.id, id),
        eq(moneyAccount.userId, userId),
        eq(moneyAccount.deleted, false),
      ),
    )
  // Another user's account and a deleted one are reported exactly like a missing one.
  if (!account) throw new MoneyError('NOT_FOUND', `${field}: account not found`)
  return account
}

/**
 * The stored opening balance from what the form shows. A credit card's debt is typed as a positive
 * number and stored negative; a negative number there would silently become an asset, so it is
 * refused.
 */
export function openingFromForm(type: AccountType, typedMinor: number): number {
  if (type !== 'credit_card') return typedMinor
  if (typedMinor < 0) {
    throw new MoneyError('INVALID', 'A card debt is typed as a positive number')
  }
  // `0 - x` rather than `-x`, so a zero debt is 0 and not -0.
  return 0 - typedMinor
}

// ---- Categories ----

/** The category a new or moved one goes under, or the reason it cannot. */
async function assertMain(
  db: Db,
  userId: string,
  kind: CategoryKind,
  parentId: unknown,
): Promise<string> {
  const id = assertId(parentId, 'parentId')
  const [main] = await db
    .select()
    .from(category)
    .where(and(eq(category.id, id), eq(category.userId, userId)))
  if (!main) throw new MoneyError('NOT_FOUND', 'parentId: category not found')
  if (main.kind !== kind)
    throw new MoneyError('INVALID', 'parentId is of another kind')
  if (main.parentId !== null)
    throw new MoneyError('INVALID', 'parentId is a subcategory itself')
  if (main.archived) throw new MoneyError('INVALID', 'parentId is archived')
  return main.id
}

export async function createCategory(
  db: Db,
  userId: string,
  input: {
    kind: CategoryKind
    name: string
    icon?: IconName
    /** Without one: its main category's, or for a main category its icon's (ADR 0019). */
    color?: ColorName | null
    /** The main category it belongs to; without one it is a main category (ADR 0014). */
    parentId?: string | null
  },
) {
  const kind = assertOneOf(input.kind, ['expense', 'income'] as const, 'kind')
  const name = assertName(input.name, 'name')
  const icon = assertOneOf(
    input.icon ?? DEFAULT_CATEGORY_ICON[kind],
    ICONS,
    'icon',
  )
  const color =
    input.color == null ? null : assertOneOf(input.color, COLORS, 'color')
  const insert = async (db: Db, parentId: string | null) => {
    const [created] = await db
      .insert(category)
      .values({
        id: crypto.randomUUID(),
        userId,
        kind,
        name,
        nameKey: nameKey(name),
        icon,
        color,
        parentId,
      })
      .returning()
    return created
  }
  const { parentId = null } = input
  try {
    if (parentId === null) return await insert(db, null)
    // Checked and written together, so the main category cannot change in between.
    return await db.transaction(async (tx) => {
      const t = tx as unknown as Db
      return insert(t, await assertMain(t, userId, kind, parentId))
    })
  } catch (error) {
    throw uniqueToConflict(error)
  }
}

/**
 * Renames a category, changes its icon or colour (null follows again), archives it, or moves it
 * under a main category (null makes it a main one). Its kind cannot change, as transactions depend
 * on it.
 */
export async function updateCategory(
  db: Db,
  userId: string,
  categoryId: string,
  changes: {
    name?: string
    icon?: IconName
    color?: ColorName | null
    archived?: boolean
    parentId?: string | null
  },
) {
  const set: Partial<typeof category.$inferInsert> = {}
  if (changes.name !== undefined) {
    set.name = assertName(changes.name, 'name')
    set.nameKey = nameKey(set.name)
  }
  if (changes.icon !== undefined) {
    set.icon = assertOneOf(changes.icon, ICONS, 'icon')
  }
  if (changes.color !== undefined) {
    set.color =
      changes.color === null
        ? null
        : assertOneOf(changes.color, COLORS, 'color')
  }
  if (changes.archived !== undefined) set.archived = changes.archived === true
  if (Object.keys(set).length === 0 && changes.parentId === undefined) {
    throw new MoneyError('INVALID', 'Nothing to change')
  }
  const id = assertId(categoryId, 'categoryId')
  const own = and(eq(category.id, id), eq(category.userId, userId))
  try {
    return await db.transaction(async (tx) => {
      const t = tx as unknown as Db
      const [existing] = await t.select().from(category).where(own)
      if (!existing) throw new MoneyError('NOT_FOUND', 'Category not found')
      const { parentId } = changes
      // One that stays where it is can be edited even while its main category is archived.
      if (parentId === null) set.parentId = null
      else if (parentId !== undefined && parentId !== existing.parentId) {
        set.parentId = await assertMain(t, userId, existing.kind, parentId)
        const [sub] = await t
          .select({ id: category.id })
          .from(category)
          .where(and(eq(category.parentId, id), eq(category.userId, userId)))
          .limit(1)
        if (sub || set.parentId === id)
          throw new MoneyError('INVALID', 'Only one level of subcategories')
      }
      const staysUnder =
        set.parentId === undefined ? existing.parentId : set.parentId
      if (set.archived === false && staysUnder !== null)
        await assertMain(t, userId, existing.kind, staysUnder)
      if (Object.keys(set).length === 0) return existing
      const [updated] = await t.update(category).set(set).where(own).returning()
      return updated
    })
  } catch (error) {
    throw uniqueToConflict(error)
  }
}

function uniqueToConflict(error: unknown) {
  if (
    !(error instanceof MoneyError) &&
    String((error as { cause?: unknown })?.cause ?? error).includes('UNIQUE')
  ) {
    return new MoneyError(
      'CONFLICT',
      'A category with this name already exists',
    )
  }
  return error
}

/**
 * The user's categories. A subcategory is also archived while its main category is (ADR 0014), and
 * without a colour of its own shows in its main category's (ADR 0019).
 */
export async function listCategories(
  db: Db,
  userId: string,
): Promise<ListedCategory[]> {
  const rows = await db
    .select()
    .from(category)
    .where(eq(category.userId, userId))
  const byId = new Map(rows.map((c) => [c.id, c]))
  return rows.map((c) => {
    const main = c.parentId === null ? null : byId.get(c.parentId)!
    return {
      ...c,
      archived: c.archived || !!main?.archived,
      ownArchived: c.archived,
      color: categoryColor(c, main),
      ownColor: c.color,
      fullName: fullCategoryName(c.name, main?.name),
    }
  })
}

// ---- Transactions ----

export type TransactionInput =
  | {
      kind: 'expense' | 'income'
      date: Day
      accountId: string
      amountMinor: number
      categoryId: string
      what?: string | null
      note?: string | null
    }
  | {
      kind: 'transfer'
      date: Day
      accountId: string
      amountMinor: number
      toAccountId: string
      /** Required when the accounts' currencies differ; equal to `amountMinor` otherwise. */
      toAmountMinor?: number
      what?: string | null
      note?: string | null
    }

/**
 * Validates input against the user's own accounts and categories; returns the row to store.
 * Archived accounts and categories take no new entries; `keep` lists the ones an edited
 * transaction already uses, which stay allowed so old entries can still be corrected. With 'all',
 * for Undo, any of the user's own are allowed.
 */
export async function validateEntry(
  db: Db,
  userId: string,
  input: TransactionInput,
  keep: ReadonlySet<string> | 'all' = new Set(),
) {
  const usable = <T extends { id: string; archived: boolean }>(
    row: T,
    field: string,
  ) => {
    if (row.archived && keep !== 'all' && !keep.has(row.id)) {
      throw new MoneyError('INVALID', `${field} is archived`)
    }
    return row
  }
  const kind = assertOneOf(
    input.kind,
    ['expense', 'income', 'transfer'] as const,
    'kind',
  )
  const date = assertDay(input.date, 'date')
  const amountMinor = assertMinor(input.amountMinor, 'amountMinor', {
    positive: true,
  })
  const account = usable(
    await getAccount(db, userId, input.accountId, 'accountId'),
    'accountId',
  )
  const common = {
    kind,
    date,
    accountId: account.id,
    amountMinor,
    what: optionalText(input.what, 'what'),
    note: optionalText(input.note, 'note'),
  }
  if (input.kind === 'transfer') {
    const to = usable(
      await getAccount(db, userId, input.toAccountId, 'toAccountId'),
      'toAccountId',
    )
    if (to.id === account.id) {
      throw new MoneyError('INVALID', 'A transfer needs two different accounts')
    }
    let toAmountMinor = amountMinor
    if (to.currency !== account.currency) {
      // Both amounts are kept, so the bank's real rate is recorded (ADR 0003, AC-15).
      toAmountMinor = assertMinor(input.toAmountMinor, 'toAmountMinor', {
        positive: true,
      })
    } else if (
      input.toAmountMinor !== undefined &&
      input.toAmountMinor !== amountMinor
    ) {
      throw new MoneyError('INVALID', 'Same-currency transfers move one amount')
    }
    return {
      ...common,
      categoryId: null,
      categoryKind: null,
      toAccountId: to.id,
      toAmountMinor,
    }
  }
  const categoryId = assertId(input.categoryId, 'categoryId')
  const main = alias(category, 'main')
  const [found] = await db
    .select({
      id: category.id,
      kind: category.kind,
      archived: sql<boolean>`${category.archived} or coalesce(${main.archived}, 0)`,
    })
    .from(category)
    .leftJoin(main, eq(main.id, category.parentId))
    .where(and(eq(category.id, categoryId), eq(category.userId, userId)))
  if (!found)
    throw new MoneyError('NOT_FOUND', 'categoryId: category not found')
  usable(found, 'categoryId')
  if (found.kind !== kind) {
    throw new MoneyError('INVALID', `An ${kind} needs an ${kind} category`)
  }
  return {
    ...common,
    categoryId: found.id,
    categoryKind: found.kind,
    toAccountId: null,
    toAmountMinor: null,
  }
}

const SAME_FIELDS = [
  'kind',
  'date',
  'accountId',
  'amountMinor',
  'categoryId',
  'toAccountId',
  'toAmountMinor',
  'what',
  'note',
] as const

/**
 * Saves a transaction under the id the client chose. Saving the same id and content again
 * returns the stored row instead of a second one, so a double tap or a retry is harmless.
 * The same id with different content is a conflict. `undo` brings back a deleted one, which may
 * use an account or category that is archived.
 */
export async function createTransaction(
  db: Db,
  userId: string,
  id: string,
  input: TransactionInput,
  { undo = false } = {},
): Promise<Transaction> {
  const txId = assertId(id, 'id')
  const row = await validateEntry(db, userId, input, undo ? 'all' : undefined)
  const [inserted] = await db
    .insert(moneyTransaction)
    .values({ id: txId, userId, ...row })
    .onConflictDoNothing({ target: moneyTransaction.id })
    .returning()
  if (inserted) return inserted
  const [existing] = await db
    .select()
    .from(moneyTransaction)
    .where(
      and(eq(moneyTransaction.id, txId), eq(moneyTransaction.userId, userId)),
    )
  const same =
    existing &&
    SAME_FIELDS.every(
      (field) => existing[field] === (row as Record<string, unknown>)[field],
    )
  if (!same) throw new MoneyError('CONFLICT', 'This id is already used')
  return existing
}

/**
 * Changes a transaction. `undo` puts back what it was before a change, which may use an account or
 * category that is archived.
 */
export async function updateTransaction(
  db: Db,
  userId: string,
  id: string,
  input: TransactionInput,
  { undo = false } = {},
): Promise<Transaction> {
  const txId = assertId(id, 'id')
  const [existing] = await db
    .select()
    .from(moneyTransaction)
    .where(
      and(eq(moneyTransaction.id, txId), eq(moneyTransaction.userId, userId)),
    )
  if (!existing) throw new MoneyError('NOT_FOUND', 'Transaction not found')
  // A transfer left by a deleted account can only be deleted (ADR 0018), even when the edit names
  // other accounts: findAccount() finds no deleted one.
  await findAccount(db, userId, existing.accountId)
  if (existing.toAccountId) await findAccount(db, userId, existing.toAccountId)
  const keep = new Set(
    [existing.accountId, existing.toAccountId, existing.categoryId].filter(
      (value): value is string => value !== null,
    ),
  )
  const row = await validateEntry(db, userId, input, undo ? 'all' : keep)
  const [updated] = await db
    .update(moneyTransaction)
    .set(row)
    .where(
      and(eq(moneyTransaction.id, txId), eq(moneyTransaction.userId, userId)),
    )
    .returning()
  if (!updated) throw new MoneyError('NOT_FOUND', 'Transaction not found')
  return updated
}

/**
 * Records an entry that waited on a device (ADR 0012). It may arrive more than once, when an
 * answer got lost. An unchanged one that is already here counts as saved, and what is here stays:
 * it may have been edited since. `revised` means it was changed on the device after a first try,
 * so the version it brings is the one to keep.
 */
export async function receiveTransaction(
  db: Db,
  userId: string,
  id: string,
  input: TransactionInput,
  { revised }: { revised: boolean },
): Promise<Transaction> {
  const txId = assertId(id, 'id')
  const [existing] = await db
    .select()
    .from(moneyTransaction)
    .where(
      and(eq(moneyTransaction.id, txId), eq(moneyTransaction.userId, userId)),
    )
  if (!existing) return createTransaction(db, userId, txId, input)
  return revised ? updateTransaction(db, userId, txId, input) : existing
}

/** Takes back an entry deleted on the device after a first try; one never recorded is fine. */
export async function withdrawTransaction(db: Db, userId: string, id: string) {
  await db
    .delete(moneyTransaction)
    .where(
      and(
        eq(moneyTransaction.id, assertId(id, 'id')),
        eq(moneyTransaction.userId, userId),
      ),
    )
  await dropDeletedAccounts(db, userId)
}

/** Deletes a transaction; returns it so the caller can offer Undo by saving it again. */
export async function deleteTransaction(db: Db, userId: string, id: string) {
  const [deleted] = await db
    .delete(moneyTransaction)
    .where(
      and(
        eq(moneyTransaction.id, assertId(id, 'id')),
        eq(moneyTransaction.userId, userId),
      ),
    )
    .returning()
  if (!deleted) throw new MoneyError('NOT_FOUND', 'Transaction not found')
  if (deleted.kind === 'transfer') await dropDeletedAccounts(db, userId)
  return deleted
}

export async function getTransaction(db: Db, userId: string, id: string) {
  const [found] = await db
    .select()
    .from(moneyTransaction)
    .where(
      and(
        eq(moneyTransaction.id, assertId(id, 'id')),
        eq(moneyTransaction.userId, userId),
      ),
    )
  if (!found) throw new MoneyError('NOT_FOUND', 'Transaction not found')
  return found
}

/** Every transaction of the user, or those since a day. */
export async function listTransactions(db: Db, userId: string, from?: Day) {
  return db
    .select()
    .from(moneyTransaction)
    .where(
      and(
        eq(moneyTransaction.userId, userId),
        from ? gte(moneyTransaction.date, from) : undefined,
      ),
    )
}

/** How many transactions each account has in a range of days; a transfer counts on both sides. */
export async function countByAccount(
  db: Db,
  userId: string,
  { from, to }: { from: Day; to: Day },
): Promise<Map<string, number>> {
  const { accountId, toAccountId, date } = moneyTransaction
  const sides = await Promise.all(
    [accountId, toAccountId].map((side) =>
      db
        .select({ id: side, uses: count() })
        .from(moneyTransaction)
        .where(
          and(eq(moneyTransaction.userId, userId), between(date, from, to)),
        )
        .groupBy(side),
    ),
  )
  const uses = new Map<string, number>()
  for (const row of sides.flat())
    if (row.id) uses.set(row.id, (uses.get(row.id) ?? 0) + row.uses)
  return uses
}

// ---- Monthly values ----

/** Sets the value of a value-tracked account for a month, replacing an earlier one (R-8). */
export async function setMonthValue(
  db: Db,
  userId: string,
  input: { accountId: string; month: Month; valueMinor: number },
): Promise<MonthValue> {
  const account = await getAccount(db, userId, input.accountId, 'accountId')
  if (!VALUE_TRACKED.has(account.type)) {
    throw new MoneyError(
      'INVALID',
      'Only investment accounts take monthly values',
    )
  }
  const month = assertMonth(input.month, 'month')
  const valueMinor = assertMinor(input.valueMinor, 'valueMinor')
  const [stored] = await db
    .insert(monthValue)
    .values({
      id: crypto.randomUUID(),
      userId,
      accountId: account.id,
      month,
      valueMinor,
    })
    .onConflictDoUpdate({
      target: [monthValue.accountId, monthValue.month],
      set: { valueMinor },
    })
    .returning()
  return stored
}

export async function deleteMonthValue(
  db: Db,
  userId: string,
  input: { accountId: string; month: Month },
) {
  await db
    .delete(monthValue)
    .where(
      and(
        eq(monthValue.userId, userId),
        eq(monthValue.accountId, assertId(input.accountId, 'accountId')),
        eq(monthValue.month, assertMonth(input.month, 'month')),
      ),
    )
}

export async function listMonthValues(db: Db, userId: string) {
  return db.select().from(monthValue).where(eq(monthValue.userId, userId))
}

// ---- Settings ----

export type Settings = {
  monthStart: MonthStart
  displayCurrency: Currency
  /** Null until the user chooses one: the app's default then (ADR 0016). */
  language: Language | null
  /** What English writes between thousands; null until chosen: a space then (MON-112). */
  numberFormat: NumberFormat | null
  /** The latest month whose values reminder the user closed (R-9). */
  remindersClosedFor: Month | null
  /** Net worth and its charts count archived accounts too (MON-68). */
  includeArchived: boolean
}

/** What the user set; the calendar month (R-31) and crowns (R-23) until they choose. */
export async function getSettings(db: Db, userId: string): Promise<Settings> {
  const [found] = await db
    .select({
      monthStart: userSetting.monthStart,
      displayCurrency: userSetting.displayCurrency,
      language: userSetting.language,
      numberFormat: userSetting.numberFormat,
      remindersClosedFor: userSetting.remindersClosedFor,
      includeArchived: userSetting.includeArchived,
    })
    .from(userSetting)
    .where(eq(userSetting.userId, userId))
  return (
    found ?? {
      monthStart: CALENDAR_MONTH,
      displayCurrency: BASE_CURRENCY,
      language: null,
      numberFormat: null,
      remindersClosedFor: null,
      includeArchived: false,
    }
  )
}

export async function setMonthStart(db: Db, userId: string, input: MonthStart) {
  const monthStart = assertMonthStart(input, 'monthStart')
  await db
    .insert(userSetting)
    .values({ userId, monthStart })
    .onConflictDoUpdate({
      target: userSetting.userId,
      set: { monthStart, updatedAt: new Date() },
    })
}

export async function setDisplayCurrency(
  db: Db,
  userId: string,
  input: Currency,
) {
  if (!CURRENCIES.includes(input))
    throw new MoneyError('INVALID', 'displayCurrency is not known')
  await db
    .insert(userSetting)
    .values({ userId, displayCurrency: input })
    .onConflictDoUpdate({
      target: userSetting.userId,
      set: { displayCurrency: input, updatedAt: new Date() },
    })
}

export async function setIncludeArchived(
  db: Db,
  userId: string,
  input: boolean,
) {
  if (typeof input !== 'boolean')
    throw new MoneyError('INVALID', 'includeArchived must be true or false')
  await db
    .insert(userSetting)
    .values({ userId, includeArchived: input })
    .onConflictDoUpdate({
      target: userSetting.userId,
      set: { includeArchived: input, updatedAt: new Date() },
    })
}

/** Closes the reminder for a month's values (R-9), or with null shows it again. */
export async function setRemindersClosedFor(
  db: Db,
  userId: string,
  input: Month | null,
) {
  const remindersClosedFor =
    input === null ? null : assertMonth(input, 'remindersClosedFor')
  await db
    .insert(userSetting)
    .values({ userId, remindersClosedFor })
    .onConflictDoUpdate({
      target: userSetting.userId,
      set: { remindersClosedFor, updatedAt: new Date() },
    })
}

export async function setLanguage(db: Db, userId: string, input: Language) {
  if (!isLanguage(input)) throw new MoneyError('INVALID', 'language is unknown')
  await db
    .insert(userSetting)
    .values({ userId, language: input })
    .onConflictDoUpdate({
      target: userSetting.userId,
      set: { language: input, updatedAt: new Date() },
    })
}

export async function setNumberFormat(
  db: Db,
  userId: string,
  input: NumberFormat,
) {
  if (!isNumberFormat(input))
    throw new MoneyError('INVALID', 'numberFormat is unknown')
  await db
    .insert(userSetting)
    .values({ userId, numberFormat: input })
    .onConflictDoUpdate({
      target: userSetting.userId,
      set: { numberFormat: input, updatedAt: new Date() },
    })
}

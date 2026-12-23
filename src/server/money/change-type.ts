// Changing an account's type after it is created (MON-69). Within a kind only the type changes.
// Between accounts that add up transactions and value-tracked ones the balance is made another way
// (ADR 0005), so the caller has to confirm a change of the balance first. Transactions always stay.
import { and, eq } from 'drizzle-orm'
import type { Db } from '../db/client.ts'
import { moneyAccount, monthValue } from '../db/schema.ts'
import { monthOf } from './calendar.ts'
import {
  findAccount,
  listMonthValues,
  listTransactions,
  updateAccount,
} from './ledger.ts'
import { loadRateBook } from './rates.ts'
import { listRecurring } from './recurring.ts'
import { computeMonthEndBalances } from './reports.ts'
import {
  ACCOUNT_GROUP,
  ACCOUNT_TYPES,
  MoneyError,
  VALUE_TRACKED,
  type AccountType,
  type Day,
  type MonthStart,
} from './types.ts'

export type ChangeResult =
  | { status: 'saved' }
  /** Nothing saved: today's balance would change. Saved when sent again with `token`. */
  | { status: 'confirm'; before: number; after: number; token: string }
  /** Nothing saved: these active payments use the account, and an investment can't have them. */
  | { status: 'recurring'; names: string[] }

/**
 * Saves the account's form, its type included. Call it in a transaction.
 *
 * An account that becomes value-tracked gets its month-end balances as values, so its history stays
 * as it was (owner, 2026-12-23); values it has from an earlier time come back instead. The other way
 * round values are kept, unused, or removed when they are only those balances, as changing back
 * makes them again.
 */
export async function changeAccount(
  db: Db,
  userId: string,
  accountId: string,
  type: AccountType,
  changes: Omit<Parameters<typeof updateAccount>[3], 'archived'>,
  {
    today,
    monthStart,
    confirmed,
  }: { today: Day; monthStart: MonthStart; confirmed?: string },
): Promise<ChangeResult> {
  if (!ACCOUNT_TYPES.includes(type))
    throw new MoneyError('INVALID', 'type is not known')
  const account = await findAccount(db, userId, accountId)
  const mine = and(
    eq(moneyAccount.id, account.id),
    eq(moneyAccount.userId, userId),
  )
  // In another group it goes last (MON-72).
  const moved = {
    type,
    ...(ACCOUNT_GROUP[type] !== ACCOUNT_GROUP[account.type] && {
      position: null,
    }),
  }
  const tracked = VALUE_TRACKED.has(type)
  if (tracked === VALUE_TRACKED.has(account.type)) {
    await updateAccount(db, userId, account.id, changes)
    if (type !== account.type)
      await db.update(moneyAccount).set(moved).where(mine)
    return { status: 'saved' }
  }

  if (tracked) {
    const names = (await listRecurring(db, userId))
      .filter((r) => !r.ended && r.accountId === account.id)
      .map((r) => r.name)
    if (names.length > 0) return { status: 'recurring', names }
  }

  const [transactions, allValues, book] = await Promise.all([
    listTransactions(db, userId),
    listMonthValues(db, userId),
    loadRateBook(db),
  ])
  const values = allValues.filter((v) => v.accountId === account.id)
  const balances = (as: typeof account, by: typeof values) =>
    computeMonthEndBalances(
      [{ ...as, picture: null, pictureWebsite: null }],
      transactions,
      by,
      book,
      {
        from: monthOf(as.openedOn, monthStart),
        to: monthOf(today, monthStart),
        today,
        monthStart,
      },
    )[0].months
  const now = (as: typeof account, by: typeof values) =>
    balances(as, by).at(-1)?.minor ?? as.openingBalanceMinor

  // Validated by updateAccount(); a refused change rolls everything back or is not saved at all.
  const next = {
    ...account,
    openingBalanceMinor:
      changes.openingBalanceMinor ?? account.openingBalanceMinor,
    openedOn: changes.openedOn ?? account.openedOn,
  }
  /** What the account's transactions add up to, month by month. */
  const summed = balances(
    { ...next, type: tracked ? account.type : type },
    values,
  )
  const filled = tracked && values.length === 0
  const before = now(account, values)
  const after =
    filled || !tracked
      ? (summed.at(-1)?.minor ?? next.openingBalanceMinor)
      : now({ ...next, type }, values)
  const token = [type, before, after].join(':')
  if (before !== after && confirmed !== token)
    return { status: 'confirm', before, after, token }

  await updateAccount(db, userId, account.id, changes)
  await db.update(moneyAccount).set(moved).where(mine)
  if (filled && summed.length > 0)
    await db.insert(monthValue).values(
      summed.map(({ month, minor }) => ({
        id: crypto.randomUUID(),
        userId,
        accountId: account.id,
        month,
        valueMinor: minor,
      })),
    )
  if (
    !tracked &&
    values.every((v) =>
      summed.some((s) => s.month === v.month && s.minor === v.valueMinor),
    )
  )
    await db
      .delete(monthValue)
      .where(
        and(
          eq(monthValue.userId, userId),
          eq(monthValue.accountId, account.id),
        ),
      )
  return { status: 'saved' }
}

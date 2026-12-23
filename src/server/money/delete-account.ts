// Deleting an archived account with its history (MON-67, ADR 0018).
import { and, count, eq, inArray, ne, or } from 'drizzle-orm'
import type { Db } from '../db/client.ts'
import {
  accountPicture,
  moneyAccount,
  moneyTransaction,
  monthValue,
  recurring,
  recurringMonth,
} from '../db/schema.ts'
import { dropDeletedAccounts, findAccount, nameKey } from './ledger.ts'
import { MoneyError, defaultAccountLook } from './types.ts'

/** What deleting an account takes with it, and what stays with the user's other accounts. */
export type Deletion = {
  transactions: number
  values: number
  recurring: number
  /** Transfers with accounts that stay: they stay there, without this account's name. */
  transfersKept: number
}

/** The account's transactions that go: all but its transfers with accounts that still exist. */
function going(db: Db, userId: string, accountId: string) {
  const gone = db
    .select({ id: moneyAccount.id })
    .from(moneyAccount)
    .where(and(eq(moneyAccount.userId, userId), eq(moneyAccount.deleted, true)))
  const { kind, accountId: from, toAccountId: to } = moneyTransaction
  return and(
    eq(moneyTransaction.userId, userId),
    or(
      and(eq(from, accountId), or(ne(kind, 'transfer'), inArray(to, gone))),
      and(eq(to, accountId), inArray(from, gone)),
    ),
  )
}

const paymentsOf = (userId: string, accountId: string) =>
  and(
    eq(recurring.userId, userId),
    or(
      eq(recurring.accountId, accountId),
      eq(recurring.toAccountId, accountId),
    ),
  )

export async function deletionOf(
  db: Db,
  userId: string,
  accountId: string,
): Promise<Deletion> {
  const { id } = await findAccount(db, userId, accountId)
  const [[all], [going_], [values], [payments]] = await Promise.all([
    db
      .select({ n: count() })
      .from(moneyTransaction)
      .where(
        and(
          eq(moneyTransaction.userId, userId),
          or(
            eq(moneyTransaction.accountId, id),
            eq(moneyTransaction.toAccountId, id),
          ),
        ),
      ),
    db
      .select({ n: count() })
      .from(moneyTransaction)
      .where(going(db, userId, id)),
    db
      .select({ n: count() })
      .from(monthValue)
      .where(and(eq(monthValue.userId, userId), eq(monthValue.accountId, id))),
    db.select({ n: count() }).from(recurring).where(paymentsOf(userId, id)),
  ])
  return {
    transactions: going_.n,
    values: values.n,
    recurring: payments.n,
    transfersKept: all.n - going_.n,
  }
}

/**
 * Deletes an archived account and everything only it had, in one database transaction. `typedName`
 * is what the user typed to confirm. There is no way back.
 */
export async function deleteAccount(
  db: Db,
  userId: string,
  accountId: string,
  typedName: string,
): Promise<void> {
  await db.transaction(async (tx) => {
    const t = tx as unknown as Db
    const account = await findAccount(t, userId, accountId)
    if (!account.archived)
      throw new MoneyError('INVALID', 'Only an archived account can be deleted')
    if (nameKey(typedName.trim()) !== nameKey(account.name))
      throw new MoneyError('INVALID', 'The name does not match')
    const { id } = account

    // Their confirmed and skipped months go with them.
    await t.delete(recurring).where(paymentsOf(userId, id))
    // A payment that stays may have been confirmed from this account before it was moved to another.
    // Those months count as skipped, or they would be due again.
    await t
      .update(recurringMonth)
      .set({ transactionId: null })
      .where(
        and(
          eq(recurringMonth.userId, userId),
          inArray(
            recurringMonth.transactionId,
            t
              .select({ id: moneyTransaction.id })
              .from(moneyTransaction)
              .where(going(t, userId, id)),
          ),
        ),
      )
    await t.delete(moneyTransaction).where(going(t, userId, id))
    await t
      .delete(monthValue)
      .where(and(eq(monthValue.userId, userId), eq(monthValue.accountId, id)))
    await t
      .delete(accountPicture)
      .where(
        and(
          eq(accountPicture.userId, userId),
          eq(accountPicture.accountId, id),
        ),
      )
    await t
      .update(moneyAccount)
      .set(emptied(account.currency))
      .where(and(eq(moneyAccount.id, id), eq(moneyAccount.userId, userId)))
    await dropDeletedAccounts(t, userId)
  })
}

/** What is left of a deleted account's row. */
export const emptied = (currency: typeof moneyAccount.$inferSelect.currency) =>
  ({
    name: '',
    currency,
    type: 'checking',
    openingBalanceMinor: 0,
    openedOn: '1970-01-01',
    ...defaultAccountLook('checking', currency),
    valueReminder: 'monthly',
    position: null,
    overviewPosition: null,
    everyday: null,
    archived: true,
    deleted: true,
  }) as const

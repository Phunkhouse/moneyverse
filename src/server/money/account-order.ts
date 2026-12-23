// The user's own order of accounts (MON-72): one within each group on Účty, which the lists for
// choosing an account follow, and one for Přehled.
import { and, eq, inArray, sql } from 'drizzle-orm'
import type { Db } from '../db/client.ts'
import { moneyAccount } from '../db/schema.ts'
import { listAccounts } from './ledger.ts'
import {
  ACCOUNT_GROUP,
  ACCOUNT_GROUPS,
  MoneyError,
  type AccountType,
} from './types.ts'

export type OrderedList = 'accounts' | 'overview'

/** Accounts from listAccounts() as Účty lists them: group by group, each in the user's order. */
export function byGroup<T>(items: T[], typeOf: (item: T) => AccountType): T[] {
  const rank = (item: T) => ACCOUNT_GROUPS.indexOf(ACCOUNT_GROUP[typeOf(item)])
  return items.toSorted((a, b) => rank(a) - rank(b))
}

/** Přehled's own order; accounts without a place in it go last, as they come. */
export function inOverviewOrder<T>(
  items: T[],
  positionOf: (item: T) => number | null,
): T[] {
  const rank = (item: T) => positionOf(item) ?? Number.MAX_SAFE_INTEGER
  return items.toSorted((a, b) => rank(a) - rank(b))
}

/**
 * Saves the order of the user's accounts, first to last. An active account that is not in `ids`,
 * such as one added on another device meanwhile, goes after them.
 */
export async function saveAccountOrder(
  db: Db,
  userId: string,
  list: OrderedList,
  ids: string[],
): Promise<void> {
  if (new Set(ids).size !== ids.length)
    throw new MoneyError('INVALID', 'An account is in the order twice')
  await db.transaction(async (tx) => {
    const t = tx as unknown as Db
    const accounts = await listAccounts(t, userId)
    const mine = new Set(accounts.map((a) => a.id))
    // Another user's account is reported exactly like a missing one.
    if (!ids.every((id) => mine.has(id)))
      throw new MoneyError('NOT_FOUND', 'Account not found')
    const listed = new Set(ids)
    const others = accounts.filter((a) => !a.archived && !listed.has(a.id))
    const order = [
      ...ids,
      ...(list === 'overview'
        ? inOverviewOrder(others, (a) => a.overviewPosition)
        : others
      ).map((a) => a.id),
    ]
    if (order.length === 0) return
    const place = sql`case ${moneyAccount.id} ${sql.join(
      order.map((id, i) => sql`when ${id} then ${i}`),
      sql` `,
    )} end`
    await t
      .update(moneyAccount)
      .set(
        list === 'accounts' ? { position: place } : { overviewPosition: place },
      )
      .where(
        and(eq(moneyAccount.userId, userId), inArray(moneyAccount.id, order)),
      )
  })
}

/** Lets Přehled pick its accounts itself again. */
export async function clearOverviewOrder(db: Db, userId: string) {
  await db
    .update(moneyAccount)
    .set({ overviewPosition: null })
    .where(eq(moneyAccount.userId, userId))
}

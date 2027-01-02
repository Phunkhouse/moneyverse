// Recurring payments (R-15, R-16, R-30, ADR 0010). A payment is due at most once in a calendar
// month, so the payment and the month name one occurrence. It becomes a transaction when the user
// confirms it, or by itself at a time the user set; until then it stays unconfirmed, however late.
import { and, eq, gte, isNotNull, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/sqlite-core'
import type { Db } from '../db/client.ts'
import {
  category,
  moneyAccount,
  moneyTransaction,
  recurring,
  recurringMonth,
} from '../db/schema.ts'
import { toSafeNumber } from './arithmetic.ts'
import {
  addMonths,
  assertDay,
  assertMonth,
  isTime,
  monthsBetween,
} from './calendar.ts'
import {
  assertId,
  assertName,
  createTransaction,
  findAccount,
  validateEntry,
  type Transaction,
  type TransactionInput,
} from './ledger.ts'
import { MoneyError, type Day, type Month } from './types.ts'

export type Recurring = typeof recurring.$inferSelect
export type RecurringMonth = typeof recurringMonth.$inferSelect

/** The longest time between two payments: 10 years. */
export const MAX_EVERY_MONTHS = 120

/** How often a payment repeats, in whole months; whole years are 12, 24 and so on. */
export function isEveryMonths(value: unknown): value is number {
  return (
    Number.isInteger(value) &&
    (value as number) >= 1 &&
    (value as number) <= MAX_EVERY_MONTHS
  )
}

type Schedule = Pick<Recurring, 'startsOn' | 'everyMonths'>

const monthNumber = (month: Month) =>
  Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7))

/** The day a payment is due in a calendar month, or null when it is not due in it. */
export function dueDayIn(schedule: Schedule, month: Month): Day | null {
  const after = monthNumber(month) - monthNumber(schedule.startsOn.slice(0, 7))
  if (after < 0 || after % schedule.everyMonths !== 0) return null
  const [y, m] = month.split('-').map(Number)
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const day = Math.min(Number(schedule.startsOn.slice(8)), last)
  return `${month}-${String(day).padStart(2, '0')}`
}

export type OccurrenceState = 'confirmed' | 'skipped' | 'due' | 'planned'

export type Occurrence = {
  recurringId: string
  month: Month
  dueOn: Day
  state: OccurrenceState
  /** The transaction that confirmed it. */
  transactionId: string | null
  /** When it will be confirmed by itself; null when it waits for a tap, or is decided. */
  automaticAt: string | null
}

type Decision = Pick<
  RecurringMonth,
  'recurringId' | 'month' | 'dueOn' | 'transactionId'
>

/** The decisions that still count: a confirmation does not once its transaction is deleted. */
const standing = <T extends Decision>(
  decisions: T[],
  transactionIds: ReadonlySet<string>,
) =>
  decisions.filter(
    (d) => d.transactionId === null || transactionIds.has(d.transactionId),
  )

/**
 * The first day a payment is due that is neither confirmed nor skipped, however far ahead: one made
 * every 10 years is next due long after the calendar ends.
 */
export function nextDueOn(
  payment: Pick<Recurring, 'id' | 'startsOn' | 'everyMonths'>,
  decisions: Decision[],
  transactionIds: ReadonlySet<string>,
): Day {
  const decided = new Set(
    standing(decisions, transactionIds)
      .filter((d) => d.recurringId === payment.id)
      .map((d) => d.month),
  )
  let month = payment.startsOn.slice(0, 7)
  while (decided.has(month)) month = addMonths(month, payment.everyMonths)
  return dueDayIn(payment, month)!
}

/**
 * Every occurrence up to the month `to`, by day: what was confirmed or skipped, everything
 * unconfirmed since the start, and what is planned. A decision whose transaction has been deleted
 * no longer counts. `time` is today's, which decides whether an automatic one is still to come: once
 * its time has passed and it is still not recorded, it waits for a tap like any other.
 */
export function occurrencesOf(
  payments: Pick<
    Recurring,
    | 'id'
    | 'startsOn'
    | 'everyMonths'
    | 'ended'
    | 'automaticAt'
    | 'automaticFrom'
  >[],
  decisions: Decision[],
  transactionIds: ReadonlySet<string>,
  { today, time, to }: { today: Day; time: string; to: Month },
): Occurrence[] {
  const found: Occurrence[] = []
  // A month confirmed once waits for a tap after its transaction is deleted.
  const touched = new Set(decisions.map((d) => `${d.recurringId}:${d.month}`))
  const decided = new Set<string>()
  for (const d of standing(decisions, transactionIds)) {
    decided.add(`${d.recurringId}:${d.month}`)
    if (d.month > to) continue
    found.push({
      recurringId: d.recurringId,
      month: d.month,
      dueOn: d.dueOn,
      state: d.transactionId === null ? 'skipped' : 'confirmed',
      transactionId: d.transactionId,
      automaticAt: null,
    })
  }
  for (const payment of payments) {
    if (payment.ended) continue
    for (const month of monthsBetween(payment.startsOn.slice(0, 7), to)) {
      const dueOn = dueDayIn(payment, month)
      if (dueOn === null || decided.has(`${payment.id}:${month}`)) continue
      found.push({
        recurringId: payment.id,
        month,
        dueOn,
        state: dueOn <= today ? 'due' : 'planned',
        transactionId: null,
        automaticAt:
          isAutomaticOn(payment, dueOn) &&
          !isPast(payment.automaticAt, dueOn, { today, time }) &&
          !touched.has(`${payment.id}:${month}`)
            ? payment.automaticAt
            : null,
      })
    }
  }
  return found.sort((a, b) =>
    a.dueOn < b.dueOn ? -1 : a.dueOn > b.dueOn ? 1 : 0,
  )
}

type Automatic = Pick<Recurring, 'automaticAt' | 'automaticFrom'>

/** Whether a payment due on this day is confirmed by itself: not one from before that was set. */
const isAutomaticOn = <T extends Automatic>(
  payment: T,
  dueOn: Day,
): payment is T & { automaticAt: string } =>
  payment.automaticAt !== null &&
  payment.automaticFrom !== null &&
  dueOn >= payment.automaticFrom

const isPast = (
  at: string,
  dueOn: Day,
  { today, time }: { today: Day; time: string },
) => dueOn < today || (dueOn === today && at <= time)

export type RecurringTotals = {
  /** Payments and transfers, planned ones too: what leaves the accounts in the month. */
  outCzk: number
  incomeCzk: number
  estimated: boolean
  /** Some amount in EUR or USD has no rate and is left out. */
  missingRate: boolean
}

/** A month's recurring money in CZK. A skipped payment does not count. */
export function recurringTotals(
  items: {
    kind: Recurring['kind']
    state: OccurrenceState
    czk: number | null
    estimated: boolean
  }[],
): RecurringTotals {
  const counted = items.filter((i) => i.state !== 'skipped')
  const sum = (of: typeof items) =>
    toSafeNumber(of.reduce((all, i) => all + BigInt(i.czk ?? 0), 0n))
  return {
    outCzk: sum(counted.filter((i) => i.kind !== 'income')),
    incomeCzk: sum(counted.filter((i) => i.kind === 'income')),
    estimated: counted.some((i) => i.czk !== null && i.estimated),
    missingRate: counted.some((i) => i.czk === null),
  }
}

export async function listRecurring(db: Db, userId: string) {
  return db.select().from(recurring).where(eq(recurring.userId, userId))
}

export async function listRecurringMonths(db: Db, userId: string) {
  return db
    .select()
    .from(recurringMonth)
    .where(eq(recurringMonth.userId, userId))
}

async function getRecurring(db: Db, userId: string, id: string) {
  const [found] = await db
    .select()
    .from(recurring)
    .where(
      and(eq(recurring.id, assertId(id, 'id')), eq(recurring.userId, userId)),
    )
  if (!found) throw new MoneyError('NOT_FOUND', 'Recurring payment not found')
  return found
}

// ---- Setting up ----

/** `entry.date` is the first day it is due; its `what` is the name. */
export type RecurringInput = {
  entry: TransactionInput
  everyMonths: number
  /** Confirmed by itself at this time, for the days from `from` on; left out, it waits for a tap. */
  automatic?: { at: string; from: Day } | null
}

async function toRow(
  db: Db,
  userId: string,
  { entry, everyMonths, automatic = null }: RecurringInput,
) {
  if (!isEveryMonths(everyMonths))
    throw new MoneyError(
      'INVALID',
      `everyMonths must be a whole number from 1 to ${MAX_EVERY_MONTHS}`,
    )
  if (automatic && !isTime(automatic.at))
    throw new MoneyError('INVALID', 'automatic.at must be a time of day')
  const name = assertName(entry.what, 'what')
  const valid = await validateEntry(db, userId, entry)
  return {
    name,
    kind: valid.kind,
    accountId: valid.accountId,
    amountMinor: valid.amountMinor,
    categoryId: valid.categoryId,
    categoryKind: valid.categoryKind,
    toAccountId: valid.toAccountId,
    toAmountMinor: valid.toAmountMinor,
    everyMonths,
    startsOn: valid.date,
    automaticAt: automatic?.at ?? null,
    automaticFrom: automatic && assertDay(automatic.from, 'automatic.from'),
  }
}

/** Creates a payment under the id the client chose; saving the same id again changes nothing. */
export async function createRecurring(
  db: Db,
  userId: string,
  id: string,
  input: RecurringInput,
): Promise<Recurring> {
  const row = await toRow(db, userId, input)
  const [created] = await db
    .insert(recurring)
    .values({ id: assertId(id, 'id'), userId, ...row })
    .onConflictDoNothing({ target: recurring.id })
    .returning()
  return created ?? getRecurring(db, userId, id)
}

/**
 * Changes what is still to come; months already confirmed or skipped stay as they were.
 * `keepSchedule` leaves the days alone while the cadence is the same, so a payment on the 31st does
 * not move to the 30th because a shorter month was next. Otherwise it starts again from the entry's
 * date. One that is automatic already keeps the day it became so, whatever its new time.
 */
export async function updateRecurring(
  db: Db,
  userId: string,
  id: string,
  input: RecurringInput,
  { keepSchedule = false } = {},
): Promise<Recurring> {
  const existing = await getRecurring(db, userId, id)
  const row = await toRow(db, userId, input)
  if (keepSchedule && row.everyMonths === existing.everyMonths)
    row.startsOn = existing.startsOn
  if (row.automaticFrom !== null && existing.automaticFrom !== null)
    row.automaticFrom = existing.automaticFrom
  const [updated] = await db
    .update(recurring)
    .set(row)
    .where(and(eq(recurring.id, existing.id), eq(recurring.userId, userId)))
    .returning()
  return updated
}

/** Ends a payment, or with `ended: false` takes that back. */
export async function setRecurringEnded(
  db: Db,
  userId: string,
  id: string,
  ended: boolean,
) {
  const existing = await getRecurring(db, userId, id)
  await db
    .update(recurring)
    .set({ ended })
    .where(and(eq(recurring.id, existing.id), eq(recurring.userId, userId)))
}

/** A stored payment as input again, for undoing an edit. */
export function toRecurringInput(row: Recurring): RecurringInput {
  const common = {
    date: row.startsOn,
    accountId: row.accountId,
    amountMinor: row.amountMinor,
    what: row.name,
  }
  return {
    everyMonths: row.everyMonths,
    automatic:
      row.automaticAt !== null && row.automaticFrom !== null
        ? { at: row.automaticAt, from: row.automaticFrom }
        : null,
    entry:
      row.kind === 'transfer'
        ? {
            ...common,
            kind: 'transfer',
            toAccountId: row.toAccountId!,
            toAmountMinor: row.toAmountMinor!,
          }
        : { ...common, kind: row.kind, categoryId: row.categoryId! },
  }
}

// ---- Deciding a month ----

/** The decision that still counts, and the day the payment is due by its schedule. */
async function occurrence(db: Db, userId: string, id: string, month: Month) {
  assertMonth(month, 'month')
  const payment = await getRecurring(db, userId, id)
  const [row] = await db
    .select()
    .from(recurringMonth)
    .where(
      and(
        eq(recurringMonth.recurringId, payment.id),
        eq(recurringMonth.month, month),
      ),
    )
  const [transaction] = row?.transactionId
    ? await db
        .select()
        .from(moneyTransaction)
        .where(
          and(
            eq(moneyTransaction.id, row.transactionId),
            eq(moneyTransaction.userId, userId),
          ),
        )
    : []
  return {
    payment,
    row,
    transaction,
    skipped: row !== undefined && row.transactionId === null,
    dueOn: payment.ended ? null : dueDayIn(payment, month),
  }
}

async function decide(
  db: Db,
  values: Pick<
    RecurringMonth,
    'recurringId' | 'userId' | 'month' | 'dueOn' | 'transactionId'
  >,
) {
  await db
    .insert(recurringMonth)
    .values(values)
    .onConflictDoUpdate({
      target: [recurringMonth.recurringId, recurringMonth.month],
      set: {
        dueOn: values.dueOn,
        transactionId: values.transactionId,
        updatedAt: new Date(),
      },
    })
}

async function crossesCurrencies(db: Db, userId: string, payment: Recurring) {
  if (payment.toAccountId === null) return false
  const [from, to] = await Promise.all([
    findAccount(db, userId, payment.accountId),
    findAccount(db, userId, payment.toAccountId),
  ])
  return from.currency !== to.currency
}

/** What differed this time: another amount, or another day it was paid on. */
export type ConfirmChanges = {
  amountMinor?: number
  /** Only for a transfer between currencies. */
  toAmountMinor?: number
  date?: Day
}

/**
 * Records a due payment as a transaction. The check and both writes are one database transaction,
 * so confirming again, by a double tap or in another tab, returns the first one. `untouched` refuses
 * a month that has any decision, also one whose transaction was deleted.
 */
export async function confirmRecurring(
  db: Db,
  userId: string,
  id: string,
  month: Month,
  today: Day,
  changes: ConfirmChanges = {},
  { untouched = false } = {},
): Promise<Transaction> {
  return db.transaction(async (t) => {
    const found = await occurrence(t, userId, id, month)
    if (untouched && found.row)
      throw new MoneyError('CONFLICT', 'This month is already decided')
    if (found.transaction) return found.transaction
    if (found.skipped)
      throw new MoneyError('CONFLICT', 'This month was skipped')
    const { payment, dueOn } = found
    if (dueOn === null || dueOn > today)
      throw new MoneyError('INVALID', 'Nothing is due in this month')
    const date = assertDay(changes.date ?? dueOn, 'date')
    if (date > today)
      throw new MoneyError('INVALID', 'date must not be in the future')
    const { entry } = toRecurringInput(payment)
    const amountMinor = changes.amountMinor ?? payment.amountMinor
    const created = await createTransaction(
      t,
      userId,
      // The id of a deleted confirmation is used again, so its late Undo cannot add a second one.
      found.row?.transactionId ?? crypto.randomUUID(),
      entry.kind === 'transfer'
        ? {
            ...entry,
            date,
            amountMinor,
            // In one currency the ledger moves the one amount.
            toAmountMinor: (await crossesCurrencies(t, userId, payment))
              ? (changes.toAmountMinor ?? entry.toAmountMinor)
              : undefined,
          }
        : { ...entry, date, amountMinor },
    )
    await decide(t, {
      recurringId: payment.id,
      userId,
      month,
      dueOn,
      transactionId: created.id,
    })
    return created
  })
}

/**
 * Records every automatic payment whose time has passed (ADR 0010), each once, on its due day. There
 * is no job: the app calls this before it reads the transactions, so they are there whenever someone
 * looks. Left to a tap: a month that was confirmed or skipped before, also if its transaction was
 * deleted since, and a payment whose account or category is archived.
 *
 * `changed` says the transactions have to be read again; `next` is the time today when one is due.
 */
export async function confirmAutomatic(
  db: Db,
  userId: string,
  { today, time }: { today: Day; time: string },
): Promise<{ changed: boolean; next: string | null }> {
  const target = alias(moneyAccount, 'target')
  const main = alias(category, 'main')
  const rows = await db
    .select({ payment: recurring, month: recurringMonth.month })
    .from(recurring)
    .innerJoin(moneyAccount, eq(moneyAccount.id, recurring.accountId))
    .leftJoin(target, eq(target.id, recurring.toAccountId))
    .leftJoin(category, eq(category.id, recurring.categoryId))
    .leftJoin(main, eq(main.id, category.parentId))
    .leftJoin(
      recurringMonth,
      and(
        eq(recurringMonth.recurringId, recurring.id),
        gte(
          recurringMonth.month,
          sql`substr(${recurring.automaticFrom}, 1, 7)`,
        ),
      ),
    )
    .where(
      and(
        eq(recurring.userId, userId),
        eq(recurring.ended, false),
        isNotNull(recurring.automaticAt),
        isNotNull(recurring.automaticFrom),
        eq(moneyAccount.archived, false),
        sql`coalesce(${target.archived}, 0) = 0`,
        sql`coalesce(${category.archived}, 0) = 0`,
        sql`coalesce(${main.archived}, 0) = 0`,
      ),
    )
  const payments = new Map(rows.map((r) => [r.payment.id, r.payment]))
  const decided = new Set(rows.map((r) => `${r.payment.id}:${r.month}`))
  let changed = false
  let next: string | null = null
  for (const payment of payments.values()) {
    const first = [payment.startsOn, payment.automaticFrom!].sort().at(-1)!
    for (const month of monthsBetween(first.slice(0, 7), today.slice(0, 7))) {
      const dueOn = dueDayIn(payment, month)
      if (
        dueOn === null ||
        dueOn > today ||
        !isAutomaticOn(payment, dueOn) ||
        decided.has(`${payment.id}:${month}`)
      )
        continue
      if (!isPast(payment.automaticAt, dueOn, { today, time })) {
        if (next === null || payment.automaticAt < next)
          next = payment.automaticAt
        continue
      }
      try {
        await confirmRecurring(
          db,
          userId,
          payment.id,
          month,
          today,
          {},
          { untouched: true },
        )
        changed = true
      } catch (error) {
        if (!(error instanceof MoneyError)) throw error
        // Another request recorded it first. Anything else leaves it waiting for a tap.
        if (error.code === 'CONFLICT') changed = true
      }
    }
  }
  return { changed, next }
}

/** Leaves one month out without ending the payment (R-30); a month ahead can be skipped too. */
export async function skipRecurring(
  db: Db,
  userId: string,
  id: string,
  month: Month,
) {
  await db.transaction(async (t) => {
    const found = await occurrence(t, userId, id, month)
    if (found.skipped) return
    if (found.transaction)
      throw new MoneyError('CONFLICT', 'This month is already confirmed')
    if (found.dueOn === null)
      throw new MoneyError('INVALID', 'Nothing is due in this month')
    await decide(t, {
      recurringId: found.payment.id,
      userId,
      month,
      dueOn: found.dueOn,
      transactionId: null,
    })
  })
}

/** Takes a skip back; a confirmed month stays. */
export async function unskipRecurring(
  db: Db,
  userId: string,
  id: string,
  month: Month,
) {
  await db.transaction(async (t) => {
    const found = await occurrence(t, userId, id, month)
    if (!found.skipped) return
    await t
      .delete(recurringMonth)
      .where(
        and(
          eq(recurringMonth.recurringId, found.payment.id),
          eq(recurringMonth.month, month),
        ),
      )
  })
}

// Recurring payments (R-15, R-16, R-30, ADR 0010). A payment is due at most once in a calendar
// month, so the payment and the month name one occurrence. It becomes a transaction only when the
// user confirms it; until then it stays unconfirmed, however late.
import { and, eq } from 'drizzle-orm'
import type { Db } from '../db/client.ts'
import { moneyTransaction, recurring, recurringMonth } from '../db/schema.ts'
import { toSafeNumber } from './arithmetic.ts'
import { addMonths, assertDay, assertMonth, monthsBetween } from './calendar.ts'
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
 * no longer counts.
 */
export function occurrencesOf(
  payments: Pick<Recurring, 'id' | 'startsOn' | 'everyMonths' | 'ended'>[],
  decisions: Decision[],
  transactionIds: ReadonlySet<string>,
  { today, to }: { today: Day; to: Month },
): Occurrence[] {
  const found: Occurrence[] = []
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
      })
    }
  }
  return found.sort((a, b) =>
    a.dueOn < b.dueOn ? -1 : a.dueOn > b.dueOn ? 1 : 0,
  )
}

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
}

async function toRow(
  db: Db,
  userId: string,
  { entry, everyMonths }: RecurringInput,
) {
  if (!isEveryMonths(everyMonths))
    throw new MoneyError(
      'INVALID',
      `everyMonths must be a whole number from 1 to ${MAX_EVERY_MONTHS}`,
    )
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
 * date.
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
 * so confirming again, by a double tap or in another tab, returns the first one.
 */
export async function confirmRecurring(
  db: Db,
  userId: string,
  id: string,
  month: Month,
  today: Day,
  changes: ConfirmChanges = {},
): Promise<Transaction> {
  return db.transaction(async (tx) => {
    const t = tx as unknown as Db
    const found = await occurrence(t, userId, id, month)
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

/** Leaves one month out without ending the payment (R-30); a month ahead can be skipped too. */
export async function skipRecurring(
  db: Db,
  userId: string,
  id: string,
  month: Month,
) {
  await db.transaction(async (tx) => {
    const t = tx as unknown as Db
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
  await db.transaction(async (tx) => {
    const t = tx as unknown as Db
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

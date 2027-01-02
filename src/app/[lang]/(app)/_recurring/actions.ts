'use server'

import { refresh } from 'next/cache'
import { isDay, isTime } from '@/server/money/calendar.ts'
import { findAccount, type TransactionInput } from '@/server/money/ledger.ts'
import { parseAmount } from '@/server/money/parse.ts'
import {
  confirmRecurring,
  createRecurring,
  isEveryMonths,
  setRecurringEnded,
  skipRecurring,
  unskipRecurring,
  updateRecurring,
} from '@/server/money/recurring.ts'
import type { IsoDate } from '@/ui/format.ts'
import { actionWords } from '@/app/_lib/action-words.ts'
import { getDb } from '@/app/_lib/db.ts'
import { formError } from '@/app/_lib/forms.ts'
import { todayInPrague } from '@/app/_lib/money.ts'
import { requireUser } from '@/app/_lib/session.ts'

type Failure = {
  status: 'error'
  message: string
  fields?: Record<string, string>
}
export type Done = { status: 'ok' } | Failure

const failure = async (error: unknown): Promise<Failure> => {
  const state = await formError(error)
  const { t } = await actionWords()
  return {
    status: 'error',
    message: state.status === 'error' ? state.message : t.forms.failed,
  }
}

/** Reads amount fields into minor units; one that is empty, zero or unreadable gets a message. */
async function amountsOf(typed: Record<string, string | null | undefined>) {
  const { t, language } = await actionWords()
  const fields: Record<string, string> = {}
  const amounts: Record<string, number> = {}
  for (const [name, text] of Object.entries(typed)) {
    if (text === null || text === undefined) continue
    try {
      const minor = parseAmount(text, language)
      if (minor !== null && minor > 0) amounts[name] = minor
      else fields[name] = t.forms.amountInvalid
    } catch {
      fields[name] = t.forms.amountInvalid
    }
  }
  return { fields, amounts }
}

/** What the payment's form sends; amounts are text, parsed here. */
export type RecurringPayload = {
  id: string
  mode: 'create' | 'update'
  kind: 'expense' | 'income' | 'transfer'
  name: string
  amount: string
  toAmount: string
  accountId: string
  toAccountId: string
  categoryId: string
  /** Whole months, years already counted as 12 each. */
  everyMonths: number
  /** The first day it is due; null when an edit leaves it alone. */
  date: string | null
  /** The next day it is due, as the form showed it: an edit starts from there. */
  nextOn: string
  /** The time it is confirmed by itself on the due day, such as `12:00`; null for a tap. */
  automaticAt: string | null
}

/**
 * Sets up or changes a recurring payment (R-15). Nothing is recorded until it is confirmed, by a tap
 * or at the payment's own time from today on (ADR 0010).
 */
export async function saveRecurringAction(
  payload: RecurringPayload,
): Promise<Done> {
  const user = await requireUser()
  const { t, formatDate } = await actionWords()

  const db = getDb()
  const { kind } = payload
  try {
    const transfer = kind === 'transfer'
    const fields: Record<string, string> = {}
    if (!payload.name.trim()) fields.name = t.forms.nameRequired
    if (!payload.accountId) fields.accountId = t.recurring.choose
    if (transfer && !payload.toAccountId)
      fields.toAccountId = t.recurring.choose
    if (transfer && payload.toAccountId === payload.accountId)
      fields.toAccountId = t.quickAdd.sameAccount
    if (!transfer && !payload.categoryId) fields.categoryId = t.recurring.choose
    if (!isEveryMonths(payload.everyMonths))
      fields.everyMonths = t.recurring.everyInvalid
    // An edit may keep a day that has passed, but earlier ones would add months to confirm.
    const today = todayInPrague()
    const earliest =
      payload.mode === 'update' && payload.nextOn < today
        ? payload.nextOn
        : today
    if (payload.date !== null) {
      if (!isDay(payload.date)) fields.date = t.forms.dateInvalid
      else if (payload.date < earliest)
        fields.date = t.recurring.dateTooEarly(formatDate(earliest as IsoDate))
    }
    if (payload.automaticAt !== null && !isTime(payload.automaticAt))
      fields.automaticAt = t.recurring.timeInvalid
    const crosses =
      transfer &&
      Object.keys(fields).length === 0 &&
      (await findAccount(db, user.id, payload.accountId)).currency !==
        (await findAccount(db, user.id, payload.toAccountId)).currency
    const typed = await amountsOf({
      amount: payload.amount,
      toAmount: crosses ? payload.toAmount : null,
    })
    Object.assign(fields, typed.fields)
    if (Object.keys(fields).length > 0)
      return { status: 'error', message: t.forms.invalid, fields }

    const common = {
      date: payload.date ?? payload.nextOn,
      accountId: payload.accountId,
      amountMinor: typed.amounts.amount,
      what: payload.name,
    }
    const entry: TransactionInput = transfer
      ? {
          ...common,
          kind,
          toAccountId: payload.toAccountId,
          toAmountMinor: typed.amounts.toAmount,
        }
      : { ...common, kind, categoryId: payload.categoryId }
    const input = {
      entry,
      everyMonths: payload.everyMonths,
      automatic:
        payload.automaticAt === null
          ? null
          : { at: payload.automaticAt, from: today },
    }
    if (payload.mode === 'create')
      await createRecurring(db, user.id, payload.id, input)
    else
      await updateRecurring(db, user.id, payload.id, input, {
        keepSchedule: payload.date === null,
      })
    refresh()
    return { status: 'ok' }
  } catch (error) {
    return await failure(error)
  }
}

/** Ends a payment, or takes that back; its confirmed transactions stay either way. */
export async function endRecurringAction(
  id: string,
  ended: boolean,
): Promise<Done> {
  const user = await requireUser()
  try {
    await setRecurringEnded(getDb(), user.id, id, ended)
    refresh()
    return { status: 'ok' }
  } catch (error) {
    return await failure(error)
  }
}

/** Records a due month as a transaction, once (R-16). `changes` are for this month only. */
export async function confirmRecurringAction(
  id: string,
  month: string,
  changes?: { amount: string; toAmount: string | null; date: string },
): Promise<{ status: 'ok'; transactionId: string; amount: string } | Failure> {
  const user = await requireUser()
  const { t, formatMoney } = await actionWords()

  const db = getDb()
  try {
    const today = todayInPrague()
    const { fields, amounts } = await amountsOf({
      amount: changes?.amount,
      toAmount: changes?.toAmount,
    })
    if (changes && (!isDay(changes.date) || changes.date > today))
      fields.date = t.forms.dateInvalid
    if (Object.keys(fields).length > 0)
      return { status: 'error', message: t.forms.invalid, fields }
    const saved = await confirmRecurring(db, user.id, id, month, today, {
      amountMinor: amounts.amount,
      toAmountMinor: amounts.toAmount,
      date: changes?.date,
    })
    const account = await findAccount(db, user.id, saved.accountId)
    refresh()
    return {
      status: 'ok',
      transactionId: saved.id,
      amount: formatMoney(saved.amountMinor, account.currency),
    }
  } catch (error) {
    return await failure(error)
  }
}

/** Skips one month (R-30), or takes the skip back. */
export async function skipRecurringAction(
  id: string,
  month: string,
  skipped: boolean,
): Promise<Done> {
  const user = await requireUser()
  try {
    await (skipped ? skipRecurring : unskipRecurring)(
      getDb(),
      user.id,
      id,
      month,
    )
    refresh()
    return { status: 'ok' }
  } catch (error) {
    return await failure(error)
  }
}

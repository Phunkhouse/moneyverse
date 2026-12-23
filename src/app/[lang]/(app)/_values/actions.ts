'use server'

import { refresh } from 'next/cache'
import {
  addMonths,
  assertMonth,
  monthOf,
  todayInPrague,
} from '@/server/money/calendar.ts'
import {
  deleteMonthValue,
  findAccount,
  listMonthValues,
  setMonthValue,
  setRemindersClosedFor,
  updateAccount,
} from '@/server/money/ledger.ts'
import { parseAmount } from '@/server/money/parse.ts'
import { VALUE_TRACKED, type ValueReminder } from '@/server/money/types.ts'
import { actionWords } from '@/app/_lib/action-words.ts'
import { getDb } from '@/app/_lib/db.ts'
import { formError } from '@/app/_lib/forms.ts'
import { monthStartOf } from '@/app/_lib/money.ts'
import { requireUser } from '@/app/_lib/session.ts'

/** How to put the values back as they were before a save: a number, or none (carried). */
export type ValuesUndo = {
  month: string
  previous: { accountId: string; valueMinor: number | null }[]
}

export type ValuesResult =
  | { status: 'ok'; saved: number; undo: ValuesUndo }
  | { status: 'error'; message: string; fields?: Record<string, string> }

/**
 * Saves the values typed for one month (R-8). An empty field leaves the account as it is, so a
 * skipped month keeps carrying the last value (AC-6). Every value is parsed and checked here.
 */
export async function saveMonthValuesAction(
  month: string,
  entries: { accountId: string; value: string }[],
): Promise<ValuesResult> {
  const user = await requireUser()
  const { t, language } = await actionWords()

  const db = getDb()
  try {
    assertMonth(month, 'month')
    const fields: Record<string, string> = {}
    const parsed: { accountId: string; valueMinor: number }[] = []
    const seen = new Set<string>()
    for (const entry of entries) {
      // One value per account: a repeated account (only a crafted request can send one) is ignored.
      if (seen.has(entry.accountId)) continue
      seen.add(entry.accountId)
      try {
        const valueMinor = parseAmount(entry.value, language)
        if (valueMinor !== null)
          parsed.push({ accountId: entry.accountId, valueMinor })
      } catch {
        fields[entry.accountId] = t.forms.amountInvalid
      }
    }
    if (Object.keys(fields).length > 0) {
      return { status: 'error', message: t.forms.invalid, fields }
    }
    // Check every account first, so a bad entry cannot leave the month half saved.
    for (const { accountId } of parsed) {
      const account = await findAccount(db, user.id, accountId)
      // Archived accounts take no new values, as they take no new transactions (ADR 0005).
      if (!VALUE_TRACKED.has(account.type) || account.archived) {
        return { status: 'error', message: t.forms.invalid }
      }
    }
    const before = await listMonthValues(db, user.id)
    const undo: ValuesUndo = { month, previous: [] }
    for (const { accountId, valueMinor } of parsed) {
      const old = before.find(
        (v) => v.accountId === accountId && v.month === month,
      )
      // setMonthValue checks that the account is the user's own investment account.
      await setMonthValue(db, user.id, { accountId, month, valueMinor })
      undo.previous.push({ accountId, valueMinor: old?.valueMinor ?? null })
    }
    refresh()
    return { status: 'ok', saved: parsed.length, undo }
  } catch (error) {
    const state = await formError(error)
    return {
      status: 'error',
      message: state.status === 'error' ? state.message : t.forms.failed,
    }
  }
}

/**
 * Reverses a save: restores the earlier values, or removes ones that did not exist. It writes
 * the snapshot taken at save time, so an edit of the same month made in between (another tab)
 * is reverted too. Acceptable for one user with a short-lived toast; revisit with R-20.
 */
export async function undoMonthValuesAction(
  undo: ValuesUndo,
): Promise<{ status: 'ok' } | { status: 'error'; message: string }> {
  const user = await requireUser()
  const { t } = await actionWords()

  const db = getDb()
  try {
    const month = assertMonth(undo.month, 'month')
    for (const { accountId, valueMinor } of undo.previous) {
      if (valueMinor === null)
        await deleteMonthValue(db, user.id, { accountId, month })
      else await setMonthValue(db, user.id, { accountId, month, valueMinor })
    }
    refresh()
    return { status: 'ok' }
  } catch (error) {
    const state = await formError(error)
    return {
      status: 'error',
      message: state.status === 'error' ? state.message : t.forms.failed,
    }
  }
}

/** Saves how often an investment asks for its value (R-9); the ledger checks the frequency. */
export async function setValueReminderAction(
  accountId: string,
  valueReminder: ValueReminder,
): Promise<{ status: 'ok' } | { status: 'error'; message: string }> {
  const user = await requireUser()
  const { t } = await actionWords()

  const db = getDb()
  try {
    const account = await findAccount(db, user.id, accountId)
    if (!VALUE_TRACKED.has(account.type) || account.archived)
      return { status: 'error', message: t.forms.invalid }
    await updateAccount(db, user.id, account.id, { valueReminder })
    refresh()
    return { status: 'ok' }
  } catch (error) {
    const state = await formError(error)
    return {
      status: 'error',
      message: state.status === 'error' ? state.message : t.forms.failed,
    }
  }
}

/**
 * Closes the reminder for a month's values on every screen and device (R-9, MON-73), or with null
 * shows it again. No month after the last one, so a later reminder can't be closed in advance.
 */
export async function closeReminderAction(
  month: string | null,
): Promise<{ status: 'ok' } | { status: 'error'; message: string }> {
  const user = await requireUser()
  const { t } = await actionWords()

  try {
    if (month !== null) {
      const current = monthOf(todayInPrague(), await monthStartOf(user.id))
      if (assertMonth(month, 'month') > addMonths(current, -1))
        return { status: 'error', message: t.forms.invalid }
    }
    await setRemindersClosedFor(getDb(), user.id, month)
    refresh()
    return { status: 'ok' }
  } catch (error) {
    const state = await formError(error)
    return {
      status: 'error',
      message: state.status === 'error' ? state.message : t.forms.failed,
    }
  }
}

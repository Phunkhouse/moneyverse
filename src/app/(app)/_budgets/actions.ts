'use server'

import { refresh } from 'next/cache'
import { monthOf } from '@/server/money/calendar.ts'
import {
  restoreBudgets,
  saveBudgets,
  type BudgetsBefore,
} from '@/server/money/budgets.ts'
import { parseAmount } from '@/server/money/parse.ts'
import { cs } from '@/ui/messages.ts'
import { getDb } from '../../_lib/db.ts'
import { formError } from '../../_lib/forms.ts'
import { monthStartOf, todayInPrague } from '../../_lib/money.ts'
import { requireUser } from '../../_lib/session.ts'

/** The month's own amounts as they were before a save. */
export type BudgetsUndo = { month: string; before: BudgetsBefore }

export type BudgetsResult =
  | { status: 'ok'; undo: BudgetsUndo }
  | { status: 'error'; message: string; fields?: Record<string, string> }

const failure = (error: unknown) => {
  const state = formError(error)
  return {
    status: 'error' as const,
    message: state.status === 'error' ? state.message : cs.forms.failed,
  }
}

/** Saves the changed budgets from the user's current month on (R-14); an empty amount ends one. */
export async function saveBudgetsAction(
  entries: { categoryId: string; value: string }[],
): Promise<BudgetsResult> {
  const user = await requireUser()
  try {
    const fields: Record<string, string> = {}
    const parsed: { categoryId: string; amountMinor: number | null }[] = []
    for (const { categoryId, value } of entries) {
      try {
        const amountMinor = parseAmount(value)
        if (amountMinor !== null && amountMinor < 0)
          fields[categoryId] = cs.budgets.negative
        else parsed.push({ categoryId, amountMinor })
      } catch {
        fields[categoryId] = cs.forms.amountInvalid
      }
    }
    if (Object.keys(fields).length > 0)
      return { status: 'error', message: cs.forms.invalid, fields }
    const month = monthOf(todayInPrague(), await monthStartOf(user.id))
    const before = await saveBudgets(getDb(), user.id, month, parsed)
    refresh()
    return { status: 'ok', undo: { month, before } }
  } catch (error) {
    return failure(error)
  }
}

/** Reverses a save, as the other short-lived undos do: an edit made in between goes too. */
export async function undoBudgetsAction(
  undo: BudgetsUndo,
): Promise<{ status: 'ok' } | { status: 'error'; message: string }> {
  const user = await requireUser()
  try {
    await restoreBudgets(getDb(), user.id, undo.month, undo.before)
    refresh()
    return { status: 'ok' }
  } catch (error) {
    return failure(error)
  }
}

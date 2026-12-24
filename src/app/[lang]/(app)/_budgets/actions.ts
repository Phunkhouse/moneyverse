'use server'

import { refresh } from 'next/cache'
import { monthOf } from '@/server/money/calendar.ts'
import {
  deleteBudget,
  restoreBudgets,
  saveBudget,
  type BudgetsBefore,
} from '@/server/money/budgets.ts'
import { parseAmount } from '@/server/money/parse.ts'
import type { ColorName, IconName } from '@/server/money/types.ts'
import { actionWords } from '@/app/_lib/action-words.ts'
import { getDb } from '@/app/_lib/db.ts'
import { formError } from '@/app/_lib/forms.ts'
import { monthStartOf, todayInPrague } from '@/app/_lib/money.ts'
import { requireUser } from '@/app/_lib/session.ts'

export type BudgetsResult =
  /** What undoes it; null when nothing changed. */
  | { status: 'ok'; undo: BudgetsBefore | null }
  | { status: 'error'; message: string; fields?: Record<string, string> }

const failure = async (error: unknown) => {
  const state = await formError(error)
  const { t } = await actionWords()
  return {
    status: 'error' as const,
    message: state.status === 'error' ? state.message : t.forms.failed,
  }
}

export type BudgetForm = {
  /** Chosen by the form, so a repeated save is the same budget. */
  id: string
  name: string
  amount: string
  icon: IconName
  color: ColorName
  categoryIds: string[]
}

/** Creates or changes a budget, its amount from the user's current month on (R-14). */
export async function saveBudgetAction(
  form: BudgetForm,
): Promise<BudgetsResult> {
  const user = await requireUser()
  const { t, language } = await actionWords()
  try {
    const fields: Record<string, string> = {}
    if (!form.name.trim()) fields.name = t.budgets.nameMissing
    let amountMinor = 0
    try {
      amountMinor = parseAmount(form.amount, language) ?? 0
      if (amountMinor <= 0) fields.amount = t.budgets.amountMissing
    } catch {
      fields.amount = t.forms.amountInvalid
    }
    if (form.categoryIds.length === 0)
      fields.categories = t.budgets.categoryMissing
    if (Object.keys(fields).length > 0)
      return { status: 'error', message: t.forms.invalid, fields }
    const month = monthOf(todayInPrague(), await monthStartOf(user.id))
    const { id, name, icon, color, categoryIds } = form
    const undo = await saveBudget(getDb(), user.id, month, id, {
      name,
      icon,
      color,
      categoryIds,
      amountMinor,
    })
    refresh()
    return { status: 'ok', undo }
  } catch (error) {
    return await failure(error)
  }
}

export async function deleteBudgetAction(id: string): Promise<BudgetsResult> {
  const user = await requireUser()
  try {
    const undo = await deleteBudget(getDb(), user.id, id)
    refresh()
    return { status: 'ok', undo }
  } catch (error) {
    return await failure(error)
  }
}

/** Reverses a save or a deletion, as the other short-lived undos do: an edit made in between goes too. */
export async function undoBudgetsAction(
  undo: BudgetsBefore,
): Promise<{ status: 'ok' } | { status: 'error'; message: string }> {
  const user = await requireUser()
  try {
    await restoreBudgets(getDb(), user.id, undo)
    refresh()
    return { status: 'ok' }
  } catch (error) {
    return await failure(error)
  }
}

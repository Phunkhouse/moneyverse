'use server'

import { refresh } from 'next/cache'
import { isDay } from '@/server/money/calendar.ts'
import {
  deleteForecast,
  restoreForecast,
  saveForecast,
  type ForecastBefore,
} from '@/server/money/forecasts.ts'
import { MAX_COST_MINOR, MAX_FORECAST_MONTHS } from '@/server/money/limits.ts'
import { parseAmount } from '@/server/money/parse.ts'
import { actionWords } from '@/app/_lib/action-words.ts'
import { getDb } from '@/app/_lib/db.ts'
import { formError } from '@/app/_lib/forms.ts'
import { todayInPrague } from '@/app/_lib/money.ts'
import { requireUser } from '@/app/_lib/session.ts'

export type ForecastResult =
  /** What undoes it; null when nothing changed. */
  | { status: 'ok'; undo: ForecastBefore | null }
  | { status: 'error'; message: string; fields?: Record<string, string> }

const failure = async (error: unknown) => {
  const state = await formError(error)
  const { t } = await actionWords()
  return {
    status: 'error' as const,
    message: state.status === 'error' ? state.message : t.forms.failed,
  }
}

export type ForecastForm = {
  /** Chosen by the form, so a repeated save is the same forecast. */
  id: string
  name: string
  categoryId: string
  comparedWith: string
  /** In CZK, as text. */
  cost: string
  startsOn: string
  months: number
  repeats: boolean
}

/** Creates or changes a forecast (R-36, ADR 0024). */
export async function saveForecastAction(
  form: ForecastForm,
): Promise<ForecastResult> {
  const user = await requireUser()
  const { t, language, exact } = await actionWords()
  try {
    const { id, name, categoryId, comparedWith, startsOn, months, repeats } =
      form
    const fields: Record<string, string> = {}
    if (!name.trim()) fields.name = t.forecasts.nameMissing
    if (!categoryId) fields.categoryId = t.forecasts.categoryMissing
    if (!comparedWith.trim())
      fields.comparedWith = t.forecasts.comparedWithMissing
    let costMinor = 0
    try {
      costMinor = parseAmount(form.cost, language) ?? 0
      if (costMinor <= 0) fields.cost = t.forecasts.costMissing
      else if (costMinor > MAX_COST_MINOR)
        fields.cost = t.forms.amountRange
          .replace('{min}', exact.formatAmount(1))
          .replace('{max}', exact.formatAmount(MAX_COST_MINOR))
    } catch {
      fields.cost = t.forms.amountInvalid
    }
    if (!isDay(startsOn)) fields.startsOn = t.forms.dateInvalid
    if (!Number.isInteger(months) || months < 1 || months > MAX_FORECAST_MONTHS)
      fields.months = t.forms.countRange(1, MAX_FORECAST_MONTHS)
    if (Object.keys(fields).length > 0)
      return { status: 'error', message: t.forms.invalid, fields }
    const undo = await saveForecast(getDb(), user.id, todayInPrague(), id, {
      name,
      categoryId,
      comparedWith,
      startsOn,
      months,
      repeats,
      costMinor,
    })
    refresh()
    return { status: 'ok', undo }
  } catch (error) {
    return await failure(error)
  }
}

export async function deleteForecastAction(
  id: string,
): Promise<ForecastResult> {
  const user = await requireUser()
  try {
    const undo = await deleteForecast(getDb(), user.id, id)
    refresh()
    return { status: 'ok', undo }
  } catch (error) {
    return await failure(error)
  }
}

/** Reverses a save or a deletion, as the other short-lived undos do: an edit made in between goes too. */
export async function undoForecastAction(
  undo: ForecastBefore,
): Promise<{ status: 'ok' } | { status: 'error'; message: string }> {
  const user = await requireUser()
  try {
    await restoreForecast(getDb(), user.id, undo)
    refresh()
    return { status: 'ok' }
  } catch (error) {
    return await failure(error)
  }
}

// Forecasts (R-36, ADR 0024): the spending of one expense category over a period, against the cost
// of another way to pay for it. Only the question is stored; spending comes from the transactions.
import { and, eq, ne } from 'drizzle-orm'
import type { Db } from '../db/client.ts'
import { forecast, forecastCost } from '../db/schema.ts'
import { assertMinor } from './arithmetic.ts'
import { addDays, assertDay, monthsAfter } from './calendar.ts'
import { assertId, assertName, listCategories } from './ledger.ts'
import { MoneyError, type Day } from './types.ts'

export const MAX_FORECAST_NAME = 40
export const MAX_COMPARED_WITH = 18
export const MAX_FORECAST_MONTHS = 24
/** Under 10 million Kč. */
export const MAX_COST_MINOR = 999_999_999

/** A cost to beat, for the rounds that start on its day or later, until the next one. */
export type ForecastCost = { validFrom: Day; amountMinor: number }

export type Forecast = {
  id: string
  name: string
  /** What is followed; a main category brings its subcategories. */
  categoryId: string
  /** The other way to pay, such as "Yearly pass". */
  comparedWith: string
  startsOn: Day
  months: number
  /** Starts again when it ends. */
  repeats: boolean
  costs: ForecastCost[]
}

/** Every forecast of the user, in the order they were created. */
export async function listForecasts(
  db: Db,
  userId: string,
): Promise<Forecast[]> {
  const [forecasts, costs] = await Promise.all([
    db
      .select()
      .from(forecast)
      .where(eq(forecast.userId, userId))
      .orderBy(forecast.createdAt, forecast.id),
    db
      .select()
      .from(forecastCost)
      .where(eq(forecastCost.userId, userId))
      .orderBy(forecastCost.validFrom),
  ])
  return forecasts.map((f) => ({
    id: f.id,
    name: f.name,
    categoryId: f.categoryId,
    comparedWith: f.comparedWith,
    startsOn: f.startsOn,
    months: f.months,
    repeats: f.repeats,
    costs: costs
      .filter((c) => c.forecastId === f.id)
      .map(({ validFrom, amountMinor }) => ({ validFrom, amountMinor })),
  }))
}

// ---- Rounds ----

/** One run of a forecast, both days included. */
export type Round = { from: Day; to: Day }

/**
 * The rounds begun by `today`, the current one last; before the start, the first one. Each is counted
 * from the first day, so a start on the 31st returns to it after a shorter month.
 */
export function roundsOf(
  {
    startsOn,
    months,
    repeats,
  }: Pick<Forecast, 'startsOn' | 'months' | 'repeats'>,
  today: Day,
): Round[] {
  const startOf = (n: number) => monthsAfter(startsOn, n * months)
  const rounds: Round[] = []
  do {
    const n = rounds.length
    rounds.push({ from: startOf(n), to: addDays(startOf(n + 1), -1) })
  } while (repeats && rounds.at(-1)!.to < today)
  return rounds
}

/** The cost a round is measured by: the one that counted on its first day. */
export function costOf(costs: ForecastCost[], round: Round): number {
  const inOrder = costs.toSorted((a, b) => (a.validFrom < b.validFrom ? -1 : 1))
  // A start moved to an earlier day has rounds from before the first cost.
  const cost =
    inOrder.findLast((c) => c.validFrom <= round.from) ?? inOrder.at(0)
  if (!cost) throw new Error('A forecast without a cost')
  return cost.amountMinor
}

// ---- Saving ----

/** A forecast as a change found it: null when it did not exist. */
export type ForecastBefore = { id: string; forecast: Forecast | null }

export type ForecastInput = Omit<Forecast, 'id' | 'costs'> & {
  costMinor: number
}

/**
 * Creates or changes a forecast. The id is chosen by the client, so a repeated save is the same
 * forecast. A new cost counts from the current round on. Returns what to give `restoreForecast` to
 * undo it, or null when nothing changed.
 */
export async function saveForecast(
  db: Db,
  userId: string,
  today: Day,
  forecastId: string,
  { costMinor, ...input }: ForecastInput,
): Promise<ForecastBefore | null> {
  assertDay(today, 'today')
  const next = checkForecast({
    ...input,
    id: forecastId,
    costs: [{ validFrom: input.startsOn, amountMinor: costMinor }],
  })
  return db.transaction(async (t) => {
    const old =
      (await listForecasts(t, userId)).find((f) => f.id === next.id) ?? null
    await assertFollowed(t, userId, next.categoryId, old)
    if (old) {
      const round = roundsOf(next, today).at(-1)!
      const sameCost = costOf(old.costs, round) === costMinor
      if (
        sameCost &&
        old.name === next.name &&
        old.categoryId === next.categoryId &&
        old.comparedWith === next.comparedWith &&
        old.startsOn === next.startsOn &&
        old.months === next.months &&
        old.repeats === next.repeats
      )
        return null
      next.costs = sameCost
        ? old.costs
        : [
            ...old.costs.filter((c) => c.validFrom < round.from),
            { validFrom: round.from, amountMinor: costMinor },
          ]
    }
    await writeForecast(t, userId, next)
    return { id: next.id, forecast: old }
  })
}

/** Deletes a forecast with its past rounds; transactions stay. Returns what undoes it. */
export async function deleteForecast(
  db: Db,
  userId: string,
  forecastId: string,
): Promise<ForecastBefore> {
  const id = assertId(forecastId, 'id')
  return db.transaction(async (t) => {
    const old = (await listForecasts(t, userId)).find((f) => f.id === id)
    if (!old) throw new MoneyError('NOT_FOUND', 'Forecast not found')
    await removeForecast(t, userId, id)
    return { id, forecast: old }
  })
}

/**
 * Puts a forecast back as a save or a deletion found it. What it gets went through the browser, so
 * everything is checked again.
 */
export async function restoreForecast(
  db: Db,
  userId: string,
  before: ForecastBefore,
) {
  const id = assertId(before.id, 'id')
  const old = before.forecast && checkForecast({ ...before.forecast, id })
  await db.transaction(async (t) => {
    if (!old) return removeForecast(t, userId, id)
    await assertFollowed(t, userId, old.categoryId, old)
    await writeForecast(t, userId, old)
  })
}

/** Everything about a forecast except whose its category is. */
export function checkForecast(input: Forecast): Forecast {
  const { months, repeats } = input
  if (!Number.isInteger(months) || months < 1 || months > MAX_FORECAST_MONTHS)
    throw new MoneyError(
      'INVALID',
      `months must be from 1 to ${MAX_FORECAST_MONTHS}`,
    )
  if (typeof repeats !== 'boolean')
    throw new MoneyError('INVALID', 'repeats must be true or false')
  const costs = input.costs.map((c) => {
    const amountMinor = assertMinor(c.amountMinor, 'cost')
    if (amountMinor <= 0 || amountMinor > MAX_COST_MINOR)
      throw new MoneyError(
        'INVALID',
        `cost must be from 1 to ${MAX_COST_MINOR}`,
      )
    return { validFrom: assertDay(c.validFrom, 'validFrom'), amountMinor }
  })
  if (costs.length === 0)
    throw new MoneyError('INVALID', 'A forecast needs a cost')
  if (new Set(costs.map((c) => c.validFrom)).size !== costs.length)
    throw new MoneyError('INVALID', 'costs: repeated day')
  return {
    id: assertId(input.id, 'id'),
    name: shortName(input.name, 'name', MAX_FORECAST_NAME),
    categoryId: input.categoryId,
    comparedWith: shortName(
      input.comparedWith,
      'comparedWith',
      MAX_COMPARED_WITH,
    ),
    startsOn: assertDay(input.startsOn, 'startsOn'),
    months,
    repeats,
    costs,
  }
}

function shortName(value: unknown, field: string, max: number): string {
  const name = assertName(value, field)
  if (name.length > max)
    throw new MoneyError('INVALID', `${field} must have 1 to ${max} characters`)
  return name
}

/** The user's own active expense category, or an archived one the forecast already follows. */
async function assertFollowed(
  db: Db,
  userId: string,
  categoryId: string,
  old: Forecast | null,
) {
  const category = (await listCategories(db, userId)).find(
    (c) => c.id === categoryId,
  )
  if (!category) throw new MoneyError('NOT_FOUND', 'Category not found')
  if (
    category.kind !== 'expense' ||
    (category.archived && old?.categoryId !== categoryId)
  )
    throw new MoneyError(
      'INVALID',
      'A forecast follows an active expense category',
    )
}

/** Its costs go with it. */
async function removeForecast(db: Db, userId: string, id: string) {
  await db
    .delete(forecast)
    .where(and(eq(forecast.userId, userId), eq(forecast.id, id)))
}

/** Writes a checked forecast whole. */
export async function writeForecast(
  db: Db,
  userId: string,
  { id, costs, ...fields }: Forecast,
) {
  const [taken] = await db
    .select({ id: forecast.id })
    .from(forecast)
    .where(and(eq(forecast.id, id), ne(forecast.userId, userId)))
  if (taken) throw new MoneyError('NOT_FOUND', 'Forecast not found')
  await db
    .insert(forecast)
    .values({ id, userId, ...fields })
    .onConflictDoUpdate({
      target: forecast.id,
      set: { ...fields, updatedAt: new Date() },
    })
  await db
    .delete(forecastCost)
    .where(
      and(eq(forecastCost.userId, userId), eq(forecastCost.forecastId, id)),
    )
  await db
    .insert(forecastCost)
    .values(costs.map((c) => ({ ...c, forecastId: id, userId })))
}

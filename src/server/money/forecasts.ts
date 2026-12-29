// Forecasts (R-36, ADR 0024): the spending of one expense category over a period, against the cost
// of another way to pay for it. Only the question is stored; spending comes from the transactions.
import { and, eq, ne } from 'drizzle-orm'
import type { Db } from '../db/client.ts'
import { forecast, forecastCost } from '../db/schema.ts'
import { assertMinor, divideRounded, toSafeNumber } from './arithmetic.ts'
import { addDays, assertDay, daysBetween, monthsAfter } from './calendar.ts'
import {
  assertId,
  assertName,
  listCategories,
  type Transaction,
} from './ledger.ts'
import {
  MAX_COMPARED_WITH,
  MAX_COST_MINOR,
  MAX_FORECAST_MONTHS,
  MAX_FORECAST_NAME,
} from './limits.ts'
import type { RateBook } from './rates.ts'
import { convertToCzk } from './reports.ts'
import { MoneyError, type Currency, type Day } from './types.ts'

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
  /** When repeating was switched off in a later round, which is then the last one. */
  stoppedOn: Day | null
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
    stoppedOn: f.stoppedOn,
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
    stoppedOn = null,
  }: Pick<Forecast, 'startsOn' | 'months' | 'repeats'> &
    Partial<Pick<Forecast, 'stoppedOn'>>,
  today: Day,
): Round[] {
  const startOf = (n: number) => monthsAfter(startsOn, n * months)
  const rounds: Round[] = []
  // Without a day to go on to, the first round is the only one.
  const until =
    repeats || (stoppedOn !== null && stoppedOn > today) ? today : stoppedOn
  do {
    const n = rounds.length
    rounds.push({ from: startOf(n), to: addDays(startOf(n + 1), -1) })
  } while (until !== null && rounds.at(-1)!.to < until)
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

export type ForecastInput = Omit<Forecast, 'id' | 'costs' | 'stoppedOn'> & {
  costMinor: number
}

/**
 * Creates or changes a forecast. The id is chosen by the client, so a repeated save is the same
 * forecast. A new cost counts from the current round on. Once it no longer repeats, the round running
 * today is the last one, and those before it stay. Returns what to give `restoreForecast` to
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
    stoppedOn: null,
    costs: [{ validFrom: input.startsOn, amountMinor: costMinor }],
  })
  return db.transaction(async (t) => {
    const old =
      (await listForecasts(t, userId)).find((f) => f.id === next.id) ?? null
    await assertFollowed(t, userId, next.categoryId, old)
    if (old) {
      if (!next.repeats)
        next.stoppedOn = !old.repeats
          ? old.stoppedOn
          : roundsOf({ ...next, repeats: true }, today).length > 1
            ? today
            : null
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
    // Missing in a file or an undo from before it was kept.
    stoppedOn:
      repeats || input.stoppedOn == null
        ? null
        : assertDay(input.stoppedOn, 'stoppedOn'),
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

// ---- Against spending ----

export type ForecastState =
  | 'too_early'
  | 'on_track'
  | 'too_close'
  | 'not_working_out'
  | 'paid_off'
  /** Also before the end, as soon as spending reaches the cost. */
  | 'not_paid_off'

export type ForecastReport = {
  round: Round
  state: ForecastState
  /** Which day of the round today is, of how many: 0 before it starts, the last one once it ended. */
  day: number
  days: number
  finished: boolean
  costCzk: number
  spentCzk: number
  /** 0 at the start, then what was spent by the end of each day up to `day`. */
  spentByDay: number[]
  /** What is spent in a month at the pace so far. */
  paceCzk: number
  /** What can be spent in a month to end up at the cost. */
  breakEvenCzk: number
  /** What the round is heading for, to 50 Kč; null while it is too early and once it ended. */
  likely: { czk: number; lowCzk: number; highCzk: number } | null
  /** The first day with a forecast. */
  forecastFrom: Day
  estimated: boolean
  missingRate: boolean
}

/** Average days in a month, in tenths. */
const MONTH_TENTHS = 304n
/** Forecast amounts are shown to 50 Kč. */
const LIKELY_STEP = 5_000n

/** How many days are too few to forecast from: 30, or a sixth of a short round but at least 14. */
const tooFewDays = (days: number) =>
  Math.max(14, Math.min(30, Math.round(days / 6)))

/** Amounts of haléře that need not be whole, compared exactly. */
type Fraction = { of: bigint; by: bigint }
const less = (a: Fraction, b: Fraction) => a.of * b.by < b.of * a.by

/**
 * A round against its cost (ADR 0024). The state is decided on exact amounts, not on the rounded
 * ones. As in budgets, an entry dated ahead counts today, and one without a rate not at all.
 */
export function computeForecast(
  forecast: Pick<Forecast, 'categoryId' | 'costs'>,
  round: Round,
  today: Day,
  ledger: {
    categories: { id: string; parentId: string | null }[]
    accounts: { id: string; currency: Currency }[]
    transactions: Transaction[]
    book: RateBook
  },
): ForecastReport {
  const days = daysBetween(round.from, round.to) + 1
  const finished = round.to < today
  const day = Math.min(days, Math.max(0, daysBetween(round.from, today) + 1))
  const costCzk = costOf(forecast.costs, round)
  const { byDay, estimated, missingRate } = spendingIn(
    forecast.categoryId,
    round,
    day,
    ledger,
  )
  const spent = byDay[day]
  const left = BigInt(days - day)

  // The whole time and each third of it: the forecast, then the ends of the range.
  const totalAtPaceOf = (from: number, to: number): Fraction => {
    const by = BigInt(to - from)
    return { of: spent * by + (byDay[to] - byDay[from]) * left, by }
  }
  const wait = tooFewDays(days)
  let range: { mid: Fraction; low: Fraction; high: Fraction } | null = null
  if (!finished && day > wait) {
    const mid = totalAtPaceOf(0, day)
    const cut = (n: number) => Math.floor((day * n) / 3)
    const all = [
      mid,
      ...[0, 1, 2].map((n) => totalAtPaceOf(cut(n), cut(n + 1))),
    ]
    range = {
      mid,
      low: all.reduce((a, b) => (less(b, a) ? b : a)),
      high: all.reduce((a, b) => (less(a, b) ? b : a)),
    }
  }

  const cost: Fraction = { of: BigInt(costCzk), by: 1n }
  const stateNow = (): ForecastState => {
    if (spent >= cost.of) return 'not_paid_off'
    if (finished) return 'paid_off'
    if (!range) return 'too_early'
    if (less(range.high, cost)) return 'on_track'
    if (less(cost, range.low)) return 'not_working_out'
    return 'too_close'
  }
  /** Never under what is already spent. */
  const shown = ({ of, by }: Fraction) => {
    const rounded = divideRounded(of, by * LIKELY_STEP) * LIKELY_STEP
    return toSafeNumber(rounded < spent ? spent : rounded)
  }
  const aMonth = (amount: bigint, inDays: number) =>
    toSafeNumber(divideRounded(amount * MONTH_TENTHS, BigInt(inDays) * 10n))
  return {
    round,
    state: stateNow(),
    day,
    days,
    finished,
    costCzk,
    spentCzk: toSafeNumber(spent),
    spentByDay: byDay.map(toSafeNumber),
    paceCzk: day === 0 ? 0 : aMonth(spent, day),
    breakEvenCzk: aMonth(cost.of, days),
    likely: range && {
      czk: shown(range.mid),
      lowCzk: shown(range.low),
      highCzk: shown(range.high),
    },
    forecastFrom: addDays(round.from, wait),
    estimated,
    missingRate,
  }
}

/** What was bought in the followed category in a round; a main one brings its subcategories. */
export function purchasesIn(
  categoryId: string,
  round: Round,
  {
    categories,
    transactions,
  }: Pick<Parameters<typeof computeForecast>[3], 'categories' | 'transactions'>,
): Transaction[] {
  const followed = new Set([
    categoryId,
    ...categories.filter((c) => c.parentId === categoryId).map((c) => c.id),
  ])
  return transactions.filter(
    (tx) =>
      tx.kind === 'expense' &&
      tx.categoryId !== null &&
      followed.has(tx.categoryId) &&
      tx.date >= round.from &&
      tx.date <= round.to,
  )
}

/** The running total of what the followed category cost, in CZK at each day's rate. */
function spendingIn(
  categoryId: string,
  round: Round,
  day: number,
  ledger: Parameters<typeof computeForecast>[3],
) {
  const { accounts, book } = ledger
  const currencyOf = new Map(accounts.map((a) => [a.id, a.currency]))
  const spent = Array.from({ length: day + 1 }, () => 0n)
  let estimated = false
  let missingRate = false
  // Before the start there is nothing to count yet, also when an entry is dated ahead.
  for (const tx of day === 0 ? [] : purchasesIn(categoryId, round, ledger)) {
    const converted = convertToCzk(
      book,
      tx.amountMinor,
      currencyOf.get(tx.accountId)!,
      tx.date,
    )
    estimated ||= converted.estimated
    if (converted.czk === null) missingRate = true
    else
      spent[Math.min(day, daysBetween(round.from, tx.date) + 1)] += BigInt(
        converted.czk,
      )
  }
  let sum = 0n
  return { byDay: spent.map((s) => (sum += s)), estimated, missingRate }
}

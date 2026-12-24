// Monthly budgets (R-14, AC-10, ADR 0009, ADR 0021): limits in CZK without rollover, each for the
// categories chosen for it. An amount counts from the month it was set for until the next one, so
// earlier months keep theirs.
import { and, eq, inArray, ne } from 'drizzle-orm'
import type { Db } from '../db/client.ts'
import {
  customBudget,
  customBudgetAmount,
  customBudgetCategory,
} from '../db/schema.ts'
import { assertMinor, divideRounded, toSafeNumber } from './arithmetic.ts'
import { assertMonth, daysBetween, firstDayOf, lastDayOf } from './calendar.ts'
import {
  assertId,
  assertName,
  assertOneOf,
  listCategories,
  type Transaction,
} from './ledger.ts'
import type { RateBook } from './rates.ts'
import { convertToCzk, type MonthFlow } from './reports.ts'
import {
  categoryColor,
  COLORS,
  ICONS,
  MoneyError,
  type ColorName,
  type Currency,
  type Day,
  type IconName,
  type Month,
  type MonthStart,
} from './types.ts'

export type BudgetAmount = { validFrom: Month; amountMinor: number }

export type Budget = {
  id: string
  name: string
  icon: IconName
  color: ColorName
  /** The categories put in it; a main one brings its subcategories (`coverOf`). */
  categoryIds: string[]
  amounts: BudgetAmount[]
}

/** Every budget of the user, also ended ones, in the order they were created. */
export async function listBudgets(db: Db, userId: string): Promise<Budget[]> {
  const [budgets, categories, amounts] = await Promise.all([
    db
      .select()
      .from(customBudget)
      .where(eq(customBudget.userId, userId))
      .orderBy(customBudget.createdAt, customBudget.id),
    db
      .select()
      .from(customBudgetCategory)
      .where(eq(customBudgetCategory.userId, userId)),
    db
      .select()
      .from(customBudgetAmount)
      .where(eq(customBudgetAmount.userId, userId))
      .orderBy(customBudgetAmount.validFrom),
  ])
  return budgets.map(({ id, name, icon, color }) => ({
    id,
    name,
    icon,
    color,
    categoryIds: categories
      .filter((c) => c.budgetId === id)
      .map((c) => c.categoryId),
    amounts: amounts
      .filter((a) => a.budgetId === id)
      .map(({ validFrom, amountMinor }) => ({ validFrom, amountMinor })),
  }))
}

/** The amount that counts in a month; 0 before the first one and once ended. */
export function amountIn(amounts: BudgetAmount[], month: Month): number {
  let latest: BudgetAmount | undefined
  for (const row of amounts)
    if (row.validFrom <= month && (!latest || latest.validFrom < row.validFrom))
      latest = row
  return latest?.amountMinor ?? 0
}

export type ActiveBudget = Budget & { amountMinor: number }

/**
 * The budgets that count in a month: with an amount, and not only for archived categories. One left
 * without any category counts until the user changes it.
 */
export function activeBudgets(
  budgets: Budget[],
  categories: { id: string; archived: boolean }[],
  month: Month,
): ActiveBudget[] {
  const archived = new Set(
    categories.filter((c) => c.archived).map((c) => c.id),
  )
  return budgets
    .map((b) => ({ ...b, amountMinor: amountIn(b.amounts, month) }))
    .filter(
      (b) =>
        b.amountMinor > 0 &&
        (b.categoryIds.length === 0 ||
          b.categoryIds.some((id) => !archived.has(id))),
    )
}

/** Which budget a category's own spending counts in, by category id. */
export type CoverOf = (categoryId: string) => string | undefined

/**
 * The only place that matches spending to budgets: a category's own budget, or else its main
 * category's.
 */
export function coverOf(
  budgets: Pick<Budget, 'id' | 'categoryIds'>[],
  categories: { id: string; parentId: string | null }[],
): CoverOf {
  const own = new Map(
    budgets.flatMap((b) => b.categoryIds.map((id) => [id, b.id] as const)),
  )
  const parents = new Map(categories.map((c) => [c.id, c.parentId]))
  return (id) => own.get(id) ?? own.get(parents.get(id) ?? '')
}

// ---- Saving ----

/** The budgets a change touched, as they were: null for one that did not exist. */
export type BudgetsBefore = { id: string; budget: Budget | null }[]

export type BudgetInput = Omit<Budget, 'id' | 'amounts'> & {
  amountMinor: number
}

/**
 * Creates or changes a budget, its amount from `month` on. The id is chosen by the client, so a
 * repeated save is the same budget. A category that was in another budget moves here. Returns what to
 * give `restoreBudgets` to undo it, or null when nothing changed.
 */
export async function saveBudget(
  db: Db,
  userId: string,
  month: Month,
  budgetId: string,
  input: BudgetInput,
): Promise<BudgetsBefore | null> {
  assertMonth(month, 'month')
  const id = assertId(budgetId, 'id')
  const look = {
    name: assertName(input.name, 'name'),
    icon: assertOneOf(input.icon, ICONS, 'icon'),
    color: assertOneOf(input.color, COLORS, 'color'),
  }
  const amountMinor = assertAmount(input.amountMinor)
  if (amountMinor === 0)
    throw new MoneyError('INVALID', 'A budget needs an amount')
  return db.transaction(async (tx) => {
    const t = tx as unknown as Db
    const budgets = await listBudgets(t, userId)
    const old = budgets.find((b) => b.id === id) ?? null
    const chosen = await chosenCategories(t, userId, input.categoryIds, old)
    // A subcategory chosen beside its main one is left to it, so it only leaves its other budget.
    const categoryIds = chosen
      .filter((c) => !chosen.some((main) => main.id === c.parentId))
      .map((c) => c.id)
    const taken = chosen.map((c) => c.id)
    const losing = budgets.filter(
      (b) => b !== old && b.categoryIds.some((c) => taken.includes(c)),
    )
    if (
      old &&
      losing.length === 0 &&
      old.name === look.name &&
      old.icon === look.icon &&
      old.color === look.color &&
      amountIn(old.amounts, month) === amountMinor &&
      old.categoryIds.length === categoryIds.length &&
      old.categoryIds.every((c) => categoryIds.includes(c))
    )
      return null
    await freeCategories(t, userId, taken)
    await writeBudget(t, userId, {
      ...look,
      id,
      categoryIds,
      amounts:
        old && amountIn(old.amounts, month) === amountMinor
          ? old.amounts
          : [
              ...(old?.amounts ?? []).filter((a) => a.validFrom !== month),
              { validFrom: month, amountMinor },
            ],
    })
    // One that had ended is only kept for its past, which goes with its last category.
    const done = losing.filter(
      (b) =>
        (b.amounts.at(-1)?.amountMinor ?? 0) === 0 &&
        b.categoryIds.every((c) => taken.includes(c)),
    )
    await removeBudgets(
      t,
      userId,
      done.map((b) => b.id),
    )
    return [
      { id, budget: old },
      ...losing.map((b) => ({ id: b.id, budget: b })),
    ]
  })
}

/** Deletes a budget with its past amounts; transactions stay. Returns what undoes it. */
export async function deleteBudget(
  db: Db,
  userId: string,
  budgetId: string,
): Promise<BudgetsBefore> {
  const id = assertId(budgetId, 'id')
  return db.transaction(async (tx) => {
    const t = tx as unknown as Db
    const budget = (await listBudgets(t, userId)).find((b) => b.id === id)
    if (!budget) throw new MoneyError('NOT_FOUND', 'Budget not found')
    await removeBudgets(t, userId, [id])
    return [{ id, budget }]
  })
}

/**
 * Puts budgets back as a save or a deletion found them. What it gets went through the browser, so
 * everything is checked again.
 */
export async function restoreBudgets(
  db: Db,
  userId: string,
  before: BudgetsBefore,
) {
  await db.transaction(async (tx) => {
    const t = tx as unknown as Db
    const spending = new Set(
      (await listCategories(t, userId))
        .filter((c) => c.kind === 'expense')
        .map((c) => c.id),
    )
    await removeBudgets(
      t,
      userId,
      before.map((b) => assertId(b.id, 'id')),
    )
    for (const { id, budget } of before) {
      if (!budget) continue
      for (const categoryId of budget.categoryIds)
        if (!spending.has(categoryId))
          throw new MoneyError('NOT_FOUND', 'Category not found')
      await writeBudget(t, userId, {
        id: assertId(id, 'id'),
        name: assertName(budget.name, 'name'),
        icon: assertOneOf(budget.icon, ICONS, 'icon'),
        color: assertOneOf(budget.color, COLORS, 'color'),
        categoryIds: budget.categoryIds,
        amounts: budget.amounts.map((a) => {
          assertMonth(a.validFrom, 'validFrom')
          return {
            validFrom: a.validFrom,
            amountMinor: assertAmount(a.amountMinor),
          }
        }),
      })
    }
  })
}

/**
 * What a budget is saved with: the user's own active expense categories, and archived ones only if it
 * had them.
 */
async function chosenCategories(
  db: Db,
  userId: string,
  ids: string[],
  old: Budget | null,
) {
  const categories = new Map(
    (await listCategories(db, userId)).map((c) => [c.id, c]),
  )
  const chosen = [...new Set(ids)].map((id) => {
    const category = categories.get(id)
    if (!category) throw new MoneyError('NOT_FOUND', 'Category not found')
    if (
      category.kind !== 'expense' ||
      (category.archived && !old?.categoryIds.includes(id))
    )
      throw new MoneyError(
        'INVALID',
        'Only an active expense category goes in a budget',
      )
    return category
  })
  if (chosen.every((c) => c.archived))
    throw new MoneyError('INVALID', 'A budget needs a category')
  return chosen
}

/** Takes categories out of whatever budget they are in. */
async function freeCategories(db: Db, userId: string, ids: string[]) {
  await db
    .delete(customBudgetCategory)
    .where(
      and(
        eq(customBudgetCategory.userId, userId),
        inArray(customBudgetCategory.categoryId, ids),
      ),
    )
}

function assertAmount(value: unknown): number {
  const amountMinor = assertMinor(value, 'amountMinor')
  if (amountMinor < 0)
    throw new MoneyError('INVALID', 'A budget cannot be negative')
  return amountMinor
}

async function removeBudgets(db: Db, userId: string, ids: string[]) {
  if (ids.length === 0) return
  // Its categories and amounts go with it.
  await db
    .delete(customBudget)
    .where(and(eq(customBudget.userId, userId), inArray(customBudget.id, ids)))
}

/** Writes a checked budget whole, taking its categories from any other. */
export async function writeBudget(db: Db, userId: string, budget: Budget) {
  const { id, name, icon, color, categoryIds, amounts } = budget
  const [taken] = await db
    .select({ id: customBudget.id })
    .from(customBudget)
    .where(and(eq(customBudget.id, id), ne(customBudget.userId, userId)))
  if (taken) throw new MoneyError('NOT_FOUND', 'Budget not found')
  await db
    .insert(customBudget)
    .values({ id, userId, name, icon, color })
    .onConflictDoUpdate({
      target: customBudget.id,
      set: { name, icon, color, updatedAt: new Date() },
    })
  const own = and(
    eq(customBudgetCategory.userId, userId),
    eq(customBudgetCategory.budgetId, id),
  )
  await db.delete(customBudgetCategory).where(own)
  if (categoryIds.length > 0) {
    await freeCategories(db, userId, categoryIds)
    await db
      .insert(customBudgetCategory)
      .values(
        categoryIds.map((categoryId) => ({ categoryId, budgetId: id, userId })),
      )
  }
  await db
    .delete(customBudgetAmount)
    .where(
      and(
        eq(customBudgetAmount.userId, userId),
        eq(customBudgetAmount.budgetId, id),
      ),
    )
  if (amounts.length > 0)
    await db
      .insert(customBudgetAmount)
      .values(amounts.map((a) => ({ ...a, budgetId: id, userId })))
}

// ---- Budgets from before ADR 0021 ----

/** A row of a budget per category (ADR 0009). */
export type CategoryBudgetRow = BudgetAmount & { categoryId: string }

/**
 * Budgets per category as custom ones, for a file exported before them. The migration
 * `0020_custom_budgets` does the same in SQL, and a test holds them together. A main category's amount
 * is lowered by its subcategories', each month by those it had, so the total stays.
 */
export function convertCategoryBudgets(
  rows: CategoryBudgetRow[],
  categories: {
    id: string
    name: string
    icon: IconName
    /** Its own, or null. */
    color: ColorName | null
    parentId?: string | null
    /** Its own state, whatever its main category's is. */
    archived: boolean
  }[],
): Omit<Budget, 'id'>[] {
  const byId = new Map(categories.map((c) => [c.id, c]))
  const rowsOf = (id: string) => rows.filter((r) => r.categoryId === id)
  const has = (id: string) => rowsOf(id).some((r) => r.amountMinor > 0)
  const kept = categories.filter(
    // An archived subcategory's did not count beside its main one's, which covers it.
    (c) => has(c.id) && !(c.archived && c.parentId && has(c.parentId)),
  )
  return kept
    .map((c) => {
      const own = rowsOf(c.id)
      const parts = kept
        .filter((sub) => sub.parentId === c.id)
        .map((sub) => rowsOf(sub.id))
      const months = new Set([own, ...parts].flat().map((r) => r.validFrom))
      return {
        name: c.name,
        icon: c.icon,
        color: categoryColor(c, byId.get(c.parentId ?? '')),
        categoryIds: [c.id],
        amounts: [...months]
          .filter((month) => own.some((r) => r.validFrom <= month))
          .sort()
          .map((validFrom) => ({
            validFrom,
            amountMinor: Math.max(
              0,
              parts.reduce(
                (left, part) => left - amountIn(part, validFrom),
                amountIn(own, validFrom),
              ),
            ),
          })),
      }
    })
    .filter((b) => b.amounts.some((a) => a.amountMinor > 0))
}

// ---- Against spending ----

/** How far ahead of the month, in points of a percent, spending is "faster" (the prototype). */
const FAST_POINTS = 8

export type BudgetState = 'ok' | 'fast' | 'over'

export type BudgetUse = {
  budgetCzk: number
  spentCzk: number
  /** Budget less spending: negative when over. */
  leftCzk: number
  /** Whole percent of the budget; the state is decided on exact amounts, not on this. */
  percent: number
  state: BudgetState
}

export type BudgetReport = {
  month: Month
  /** Which day of the month today is, of how many. */
  day: number
  days: number
  monthPercent: number
  /** All budgets together; null without any. */
  total: BudgetUse | null
  /**
   * Less is left of the total than if the same were spent every day. Stricter than a budget's own
   * `fast`, which allows some points.
   */
  belowPace: boolean
  /** The largest budget first. */
  budgets: (BudgetUse & { id: string })[]
  /** Spending no budget covers: outside the total (owner, 2026-12-22). */
  otherCzk: number
  estimated: boolean
  missingRate: boolean
}

/** Budgets against the month's spending, which already is in CZK at each day's rate (AC-15). */
export function computeBudgets(
  budgets: Pick<ActiveBudget, 'id' | 'amountMinor'>[],
  cover: CoverOf,
  flow: Pick<
    MonthFlow,
    'month' | 'spentCzk' | 'spentByCategory' | 'estimated' | 'missingRate'
  >,
  today: Day,
  monthStart: MonthStart,
): BudgetReport {
  const first = firstDayOf(flow.month, monthStart)
  const days = daysBetween(first, lastDayOf(flow.month, monthStart)) + 1
  const day = Math.min(days, Math.max(1, daysBetween(first, today) + 1))
  const against = (budgetCzk: number, spentCzk: number): BudgetUse => ({
    budgetCzk,
    spentCzk,
    leftCzk: budgetCzk - spentCzk,
    percent: percentOf(spentCzk, budgetCzk),
    state: stateOf(budgetCzk, spentCzk, day, days),
  })
  const spentIn = new Map<string, bigint>()
  for (const [categoryId, amount] of Object.entries(flow.spentByCategory)) {
    const id = cover(categoryId)
    if (id) spentIn.set(id, (spentIn.get(id) ?? 0n) + BigInt(amount))
  }
  const used = budgets
    .map(({ id, amountMinor }) => ({
      id,
      ...against(amountMinor, toSafeNumber(spentIn.get(id) ?? 0n)),
    }))
    .sort((a, b) => b.budgetCzk - a.budgetCzk)
  const sum = (of: (b: BudgetUse) => number) =>
    toSafeNumber(used.reduce((all, b) => all + BigInt(of(b)), 0n))
  const spent = sum((b) => b.spentCzk)
  const total =
    used.length > 0
      ? against(
          sum((b) => b.budgetCzk),
          spent,
        )
      : null
  return {
    month: flow.month,
    day,
    days,
    monthPercent: percentOf(day, days),
    total,
    belowPace:
      total !== null &&
      BigInt(total.leftCzk) * BigInt(days) <
        BigInt(total.budgetCzk) * BigInt(days - day),
    budgets: used,
    otherCzk: flow.spentCzk - spent,
    estimated: flow.estimated,
    missingRate: flow.missingRate,
  }
}

/**
 * What was spent in the budgets by the end of each day of the month: 0 at its start, then a sum for
 * every day up to today. The last one is the total's `spentCzk`, so an entry dated later in the month
 * counts today, and one without a rate not at all.
 */
export function spentByDay(
  { month, day }: Pick<BudgetReport, 'month' | 'day'>,
  cover: CoverOf,
  accounts: { id: string; currency: Currency }[],
  transactions: Transaction[],
  book: RateBook,
  monthStart: MonthStart,
): number[] {
  const first = firstDayOf(month, monthStart)
  const last = lastDayOf(month, monthStart)
  const currencyOf = new Map(accounts.map((a) => [a.id, a.currency]))
  const spent = Array.from({ length: day + 1 }, () => 0n)
  for (const tx of transactions) {
    if (tx.kind !== 'expense' || tx.date < first || tx.date > last) continue
    if (!tx.categoryId || !cover(tx.categoryId)) continue
    const { czk } = convertToCzk(
      book,
      tx.amountMinor,
      currencyOf.get(tx.accountId)!,
      tx.date,
    )
    if (czk !== null)
      spent[Math.min(day, daysBetween(first, tx.date) + 1)] += BigInt(czk)
  }
  let sum = 0n
  return spent.map((amount) => toSafeNumber((sum += amount)))
}

const percentOf = (part: number, whole: number) =>
  toSafeNumber(divideRounded(BigInt(part) * 100n, BigInt(whole)))

/** A budget spent to the last haléř, such as rent, is neither over nor too fast (the board). */
function stateOf(
  budget: number,
  spent: number,
  day: number,
  days: number,
): BudgetState {
  if (spent > budget) return 'over'
  if (spent === budget) return 'ok'
  const ahead =
    BigInt(spent) * 100n * BigInt(days) >
    BigInt(budget) * BigInt(day * 100 + FAST_POINTS * days)
  return ahead ? 'fast' : 'ok'
}

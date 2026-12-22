// Monthly budgets per category (R-14, AC-10, ADR 0009): limits in CZK without rollover. An amount
// counts from the month it was set for until the next one, so earlier months keep theirs.
import { and, eq } from 'drizzle-orm'
import type { Db } from '../db/client.ts'
import { budget } from '../db/schema.ts'
import { assertMinor, divideRounded, toSafeNumber } from './arithmetic.ts'
import { assertMonth, daysBetween, firstDayOf, lastDayOf } from './calendar.ts'
import { listCategories } from './ledger.ts'
import { sumByMain, type MainOf, type MonthFlow } from './reports.ts'
import { MoneyError, type Day, type Month, type MonthStart } from './types.ts'

export type Budget = typeof budget.$inferSelect

export async function listBudgets(db: Db, userId: string): Promise<Budget[]> {
  return db.select().from(budget).where(eq(budget.userId, userId))
}

/** The budgets of a month by category id; a category without one is left out. */
export function budgetsFor(
  budgets: Pick<Budget, 'categoryId' | 'validFrom' | 'amountMinor'>[],
  month: Month,
): Map<string, number> {
  const latest = new Map<string, (typeof budgets)[number]>()
  for (const row of budgets) {
    if (row.validFrom > month) continue
    const known = latest.get(row.categoryId)
    if (!known || known.validFrom < row.validFrom)
      latest.set(row.categoryId, row)
  }
  return new Map(
    [...latest.values()]
      .filter((row) => row.amountMinor > 0)
      .map((row) => [row.categoryId, row.amountMinor]),
  )
}

/**
 * The budgets that count now. An archived category takes no new entries, so its budget does not; a
 * subcategory is archived with its main one (ADR 0014).
 */
export function activeBudgetsFor(
  budgets: Parameters<typeof budgetsFor>[0],
  categories: { id: string; archived: boolean }[],
  month: Month,
): Map<string, number> {
  const active = new Set(categories.filter((c) => !c.archived).map((c) => c.id))
  return new Map(
    [...budgetsFor(budgets, month)].filter(([id]) => active.has(id)),
  )
}

/** A month's own rows before a save, to put back: an amount, or null where there was no row. */
export type BudgetsBefore = { categoryId: string; amountMinor: number | null }[]

/**
 * Sets budgets from `month` on, all or none, and returns what the month had of its own before. Null
 * or 0 ends a budget. An amount that already counts writes nothing.
 */
export async function saveBudgets(
  db: Db,
  userId: string,
  month: Month,
  entries: { categoryId: string; amountMinor: number | null }[],
): Promise<BudgetsBefore> {
  assertMonth(month, 'month')
  return db.transaction(async (tx) => {
    const t = tx as unknown as Db
    const categories = await listCategories(t, userId)
    const rows = await listBudgets(t, userId)
    const now = budgetsFor(rows, month)
    const before: BudgetsBefore = []
    for (const entry of entries) {
      const amountMinor = assertBudget(entry.amountMinor ?? 0)
      const category = categories.find((c) => c.id === entry.categoryId)
      if (!category) throw new MoneyError('NOT_FOUND', 'Category not found')
      if (category.kind !== 'expense' || category.archived)
        throw new MoneyError(
          'INVALID',
          'Only an active expense category takes a budget',
        )
      if (amountMinor === (now.get(category.id) ?? 0)) continue
      const own = rows.find(
        (r) => r.categoryId === category.id && r.validFrom === month,
      )
      before.push({
        categoryId: category.id,
        amountMinor: own?.amountMinor ?? null,
      })
      await writeBudget(t, userId, category.id, month, amountMinor)
    }
    return before
  })
}

/** Puts a month's own rows back as `saveBudgets` found them. */
export async function restoreBudgets(
  db: Db,
  userId: string,
  month: Month,
  before: BudgetsBefore,
) {
  assertMonth(month, 'month')
  await db.transaction(async (tx) => {
    const t = tx as unknown as Db
    const own = new Set((await listCategories(t, userId)).map((c) => c.id))
    for (const { categoryId, amountMinor } of before) {
      if (!own.has(categoryId))
        throw new MoneyError('NOT_FOUND', 'Category not found')
      if (amountMinor !== null) {
        await writeBudget(
          t,
          userId,
          categoryId,
          month,
          assertBudget(amountMinor),
        )
        continue
      }
      await t
        .delete(budget)
        .where(
          and(
            eq(budget.userId, userId),
            eq(budget.categoryId, categoryId),
            eq(budget.validFrom, month),
          ),
        )
    }
  })
}

function assertBudget(value: unknown): number {
  const amountMinor = assertMinor(value, 'amountMinor')
  if (amountMinor < 0)
    throw new MoneyError('INVALID', 'A budget cannot be negative')
  return amountMinor
}

async function writeBudget(
  db: Db,
  userId: string,
  categoryId: string,
  validFrom: Month,
  amountMinor: number,
) {
  await db
    .insert(budget)
    .values({ userId, categoryId, validFrom, amountMinor })
    .onConflictDoUpdate({
      target: [budget.categoryId, budget.validFrom],
      set: { amountMinor, updatedAt: new Date() },
    })
}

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
  /** All budgets together, those inside a main category's left out; null without any. */
  total: BudgetUse | null
  /** Categories with a budget, the largest budget first. */
  categories: (BudgetUse & {
    categoryId: string
    /** The main category whose budget this one is a part of (ADR 0015); null when it stands alone. */
    within: string | null
  })[]
  /** Spending no budget covers: outside the total (owner, 2026-12-22). */
  otherCzk: number
  estimated: boolean
  missingRate: boolean
}

/** Budgets against the month's spending, which already is in CZK at each day's rate (AC-15). */
export function computeBudgets(
  budgets: Map<string, number>,
  flow: Pick<
    MonthFlow,
    'month' | 'spentCzk' | 'spentByCategory' | 'estimated' | 'missingRate'
  >,
  today: Day,
  monthStart: MonthStart,
  mainOf: MainOf = (id) => id,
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
  // A main category's budget covers everything under it, a subcategory's only its own.
  const byMain = sumByMain(flow.spentByCategory, mainOf)
  const categories = [...budgets]
    .map(([categoryId, amount]) => {
      const main = mainOf(categoryId)
      const isMain = main === categoryId
      const spent = isMain ? byMain : flow.spentByCategory
      return {
        categoryId,
        within: !isMain && budgets.has(main) ? main : null,
        ...against(amount, spent[categoryId] ?? 0),
      }
    })
    .sort((a, b) => b.budgetCzk - a.budgetCzk)
  // Those inside another are left out, so nothing counts twice.
  const counted = categories.filter((c) => c.within === null)
  const sum = (of: (c: BudgetUse) => number) =>
    toSafeNumber(counted.reduce((all, c) => all + BigInt(of(c)), 0n))
  const spent = sum((c) => c.spentCzk)
  return {
    month: flow.month,
    day,
    days,
    monthPercent: percentOf(day, days),
    total:
      categories.length > 0
        ? against(
            sum((c) => c.budgetCzk),
            spent,
          )
        : null,
    categories,
    otherCzk: flow.spentCzk - spent,
    estimated: flow.estimated,
    missingRate: flow.missingRate,
  }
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

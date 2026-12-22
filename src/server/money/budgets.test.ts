import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Db } from '../db/client.ts'
import { exchangeRate, exchangeRateDay } from '../db/schema.ts'
import { createTestDb, createTestUser } from '../test/database.ts'
import {
  activeBudgetsFor,
  budgetsFor,
  computeBudgets,
  listBudgets,
  restoreBudgets,
  saveBudgets,
} from './budgets.ts'
import {
  createAccount,
  createCategory,
  createTransaction,
  listAccounts,
  listCategories,
  listTransactions,
  updateCategory,
} from './ledger.ts'
import { loadRateBook } from './rates.ts'
import { computeMonthlyFlows, mainCategoryOf } from './reports.ts'

// Invented data only (public repository).
const flow = (spentByCategory: Record<string, number>, month = '2026-11') => ({
  month,
  spentByCategory,
  spentCzk: Object.values(spentByCategory).reduce((a, b) => a + b, 0),
  estimated: false,
  missingRate: false,
})
const row = (categoryId: string, validFrom: string, amountMinor: number) => ({
  categoryId,
  validFrom,
  amountMinor,
})

describe('budgetsFor', () => {
  const rows = [
    row('food', '2026-11', 700),
    row('food', '2026-09', 600),
    row('fun', '2026-09', 300),
    row('fun', '2026-10', 0),
  ]
  const of = (month: string) => Object.fromEntries(budgetsFor(rows, month))

  it('counts an amount from its month until the next one; 0 ends it', () => {
    expect(of('2026-08')).toEqual({})
    expect(of('2026-09')).toEqual({ food: 600, fun: 300 })
    expect(of('2026-10')).toEqual({ food: 600 })
    expect(of('2027-01')).toEqual({ food: 700 })
  })
})

describe('computeBudgets', () => {
  // The 26th of 30: 86.7 % of the month, so faster means over 94.7 %.
  const states = (budget: number, spent: number, today = '2026-11-26') =>
    computeBudgets(new Map([['c', budget]]), flow({ c: spent }), today, 1)
      .categories[0]

  it('says over by the haléř, whatever the rounded percent', () => {
    expect(states(100_000, 100_001)).toMatchObject({
      state: 'over',
      leftCzk: -1,
      percent: 100,
    })
    expect(states(300_000, 346_000)).toMatchObject({
      state: 'over',
      leftCzk: -46_000,
      percent: 115,
    })
  })

  it('says faster from 8 points ahead of the month, but not when just spent', () => {
    expect(states(380_000, 361_000).state).toBe('fast')
    expect(states(380_000, 359_000).state).toBe('ok')
    expect(states(100_000, 100_000).state).toBe('ok')
    // Exactly 8 points ahead: the 15th of 30 and 58 %.
    expect(states(10_000, 5_800, '2026-11-15').state).toBe('ok')
    expect(states(10_000, 5_801, '2026-11-15').state).toBe('fast')
  })

  it('adds up budgeted categories only and keeps the rest apart', () => {
    const report = computeBudgets(
      new Map([
        ['fun', 300_000],
        ['food', 1_600_000],
      ]),
      flow({ food: 1_396_000, fun: 346_000, gifts: 90_050 }),
      '2026-11-26',
      1,
    )
    expect(report.categories.map((c) => c.categoryId)).toEqual(['food', 'fun'])
    expect(report.total).toMatchObject({
      budgetCzk: 1_900_000,
      spentCzk: 1_742_000,
      leftCzk: 158_000,
      percent: 92,
      state: 'ok',
    })
    expect(report.otherCzk).toBe(90_050)
    expect(report).toMatchObject({ day: 26, days: 30, monthPercent: 87 })
  })

  it('takes a subcategory’s budget as a part of its main one’s (ADR 0015)', () => {
    const mainOf = (id: string) => (id.startsWith('food') ? 'food' : id)
    const spending = flow({
      food: 20_000,
      'food-out': 290_000,
      'food-shop': 410_000,
      gifts: 5_000,
    })
    const report = (...budgets: [string, number][]) =>
      computeBudgets(new Map(budgets), spending, '2026-11-26', 1, mainOf)

    const both = report(['food', 1_000_000], ['food-out', 280_000])
    expect(both.categories).toMatchObject([
      { categoryId: 'food', spentCzk: 720_000, within: null },
      { categoryId: 'food-out', spentCzk: 290_000, within: 'food' },
    ])
    expect(both.categories[1].state).toBe('over')
    expect(both.total).toMatchObject({
      budgetCzk: 1_000_000,
      spentCzk: 720_000,
    })
    expect(both.otherCzk).toBe(5_000)

    // Without the main one's, it counts by itself, and the rest of the group is outside.
    const part = report(['food-out', 280_000])
    expect(part.categories).toMatchObject([{ within: null }])
    expect(part.total).toMatchObject({ budgetCzk: 280_000, spentCzk: 290_000 })
    expect(part.otherCzk).toBe(435_000)
  })

  it('counts the days of a month that starts on a set day', () => {
    expect(
      computeBudgets(new Map(), flow({ c: 5 }), '2026-12-07', 8),
    ).toMatchObject({ day: 30, days: 30, total: null, otherCzk: 5 })
    expect(computeBudgets(new Map(), flow({}), '2026-11-08', 8)).toMatchObject({
      day: 1,
      days: 30,
    })
  })
})

describe('saved budgets', () => {
  let db: Db
  let cleanup: () => Promise<void>
  let me: string
  let food: string
  let fun: string

  beforeEach(async () => {
    ;({ db, cleanup } = await createTestDb())
    me = await createTestUser(db)
    const add = async (name: string) =>
      (await createCategory(db, me, { kind: 'expense', name })).id
    food = await add('Jídlo')
    fun = await add('Zábava')
  })
  afterEach(() => cleanup())

  it('stop counting for a subcategory too when its main one is archived', async () => {
    const out = await createCategory(db, me, {
      kind: 'expense',
      name: 'Restaurace',
      parentId: food,
    })
    await saveBudgets(db, me, '2026-11', [
      { categoryId: food, amountMinor: 500_000 },
      { categoryId: out.id, amountMinor: 200_000 },
      { categoryId: fun, amountMinor: 100_000 },
    ])
    const report = async () => {
      const categories = await listCategories(db, me)
      return computeBudgets(
        activeBudgetsFor(await listBudgets(db, me), categories, '2026-11'),
        flow({ [food]: 10_000, [out.id]: 30_000, [fun]: 5_000 }),
        '2026-11-26',
        1,
        mainCategoryOf(categories),
      )
    }
    expect(await report()).toMatchObject({
      total: { budgetCzk: 600_000, spentCzk: 45_000 },
      otherCzk: 0,
    })

    await updateCategory(db, me, food, { archived: true })
    const archived = await report()
    expect(archived.categories.map((c) => c.categoryId)).toEqual([fun])
    expect(archived).toMatchObject({
      total: { budgetCzk: 100_000, spentCzk: 5_000 },
      otherCzk: 40_000,
    })

    // Restored, both count again.
    await updateCategory(db, me, food, { archived: false })
    expect((await report()).total?.budgetCzk).toBe(600_000)
  })

  const stored = async (month: string) =>
    Object.fromEntries(budgetsFor(await listBudgets(db, me), month))

  it('changes this month on, keeps earlier months, and can be undone', async () => {
    await saveBudgets(db, me, '2026-10', [
      { categoryId: food, amountMinor: 600_000 },
      { categoryId: fun, amountMinor: 300_000 },
    ])
    const before = await saveBudgets(db, me, '2026-11', [
      { categoryId: food, amountMinor: 700_000 },
      { categoryId: fun, amountMinor: null },
    ])
    expect(await stored('2026-10')).toEqual({ [food]: 600_000, [fun]: 300_000 })
    expect(await stored('2026-11')).toEqual({ [food]: 700_000 })

    await restoreBudgets(db, me, '2026-11', before)
    expect(await stored('2026-11')).toEqual({ [food]: 600_000, [fun]: 300_000 })
    expect(await listBudgets(db, me)).toHaveLength(2)
  })

  it('replaces an amount within its month, and writes nothing unchanged', async () => {
    await saveBudgets(db, me, '2026-11', [{ categoryId: food, amountMinor: 1 }])
    expect(
      await saveBudgets(db, me, '2026-11', [
        { categoryId: food, amountMinor: 2 },
      ]),
    ).toEqual([{ categoryId: food, amountMinor: 1 }])
    expect(
      await saveBudgets(db, me, '2026-12', [
        { categoryId: food, amountMinor: 2 },
        { categoryId: fun, amountMinor: null },
      ]),
    ).toEqual([])
    expect(await listBudgets(db, me)).toHaveLength(1)
  })

  it('saves all or none, and refuses what cannot have a budget', async () => {
    const pay = await createCategory(db, me, { kind: 'income', name: 'Mzda' })
    const old = await createCategory(db, me, { kind: 'expense', name: 'Staré' })
    await updateCategory(db, me, old.id, { archived: true })
    for (const bad of [
      { categoryId: pay.id, amountMinor: 100 },
      { categoryId: old.id, amountMinor: 100 },
      { categoryId: food, amountMinor: -100 },
      { categoryId: food, amountMinor: 1.5 },
      { categoryId: 'nowhere', amountMinor: 100 },
    ])
      await expect(
        saveBudgets(db, me, '2026-11', [
          { categoryId: fun, amountMinor: 100 },
          bad,
        ]),
      ).rejects.toThrow()
    expect(await listBudgets(db, me)).toEqual([])
  })

  it("never touches another user's categories", async () => {
    const other = await createTestUser(db, 'Někdo jiný')
    await saveBudgets(db, me, '2026-11', [
      { categoryId: food, amountMinor: 500 },
    ])
    await expect(
      saveBudgets(db, other, '2026-11', [{ categoryId: food, amountMinor: 1 }]),
    ).rejects.toThrow('not found')
    await expect(
      restoreBudgets(db, other, '2026-11', [
        { categoryId: food, amountMinor: null },
      ]),
    ).rejects.toThrow('not found')
    expect(await listBudgets(db, other)).toEqual([])
    expect(await stored('2026-11')).toEqual({ [food]: 500 })
  })

  it("counts euros at their day's rate, in the user's own month (AC-15)", async () => {
    await db.insert(exchangeRate).values([
      { validFor: '2026-11-06', currency: 'EUR', amount: 1, rateMilli: 24_000 },
      { validFor: '2026-11-09', currency: 'EUR', amount: 1, rateMilli: 25_005 },
    ])
    await db.insert(exchangeRateDay).values([
      { day: '2026-11-06', validFor: '2026-11-06' },
      { day: '2026-11-09', validFor: '2026-11-09' },
    ])
    const euro = await createAccount(db, me, {
      name: 'Cesty',
      type: 'checking',
      currency: 'EUR',
      openedOn: '2026-01-01',
    })
    for (const date of ['2026-11-06', '2026-11-09'])
      await createTransaction(db, me, crypto.randomUUID(), {
        kind: 'expense',
        date,
        accountId: euro.id,
        amountMinor: 1_010,
        categoryId: food,
      })
    const [month] = computeMonthlyFlows(
      await listAccounts(db, me),
      await listTransactions(db, me),
      await loadRateBook(db),
      ['2026-11'],
      8,
    )
    // Only the 9th is in 8 November to 7 December: 10.10 € × 25.005 = 252.5505 Kč.
    const report = computeBudgets(
      new Map([[food, 25_254]]),
      month,
      '2026-11-10',
      8,
    )
    expect(report.categories[0]).toMatchObject({
      spentCzk: 25_255,
      state: 'over',
    })
  })
})

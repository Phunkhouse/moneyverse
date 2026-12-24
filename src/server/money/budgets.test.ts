import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Db } from '../db/client.ts'
import { exchangeRate, exchangeRateDay } from '../db/schema.ts'
import { createTestDb, createTestUser } from '../test/database.ts'
import {
  activeBudgets,
  amountIn,
  computeBudgets,
  coverOf,
  deleteBudget,
  listBudgets,
  restoreBudgets,
  saveBudget,
  spentByDay,
  type BudgetInput,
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
import { computeMonthlyFlows } from './reports.ts'

// Invented data only (public repository).
const flow = (spentByCategory: Record<string, number>, month = '2026-11') => ({
  month,
  spentByCategory,
  spentCzk: Object.values(spentByCategory).reduce((a, b) => a + b, 0),
  estimated: false,
  missingRate: false,
})
/** Each budget covers the category of the same name. */
const compute = (
  budgets: Record<string, number>,
  spending: ReturnType<typeof flow>,
  today = '2026-11-26',
  monthStart = 1,
) =>
  computeBudgets(
    Object.entries(budgets).map(([id, amountMinor]) => ({ id, amountMinor })),
    (id) => (id in budgets ? id : undefined),
    spending,
    today,
    monthStart,
  )

describe('amountIn', () => {
  it('counts an amount from its month until the next one; 0 ends it', () => {
    const amounts = [
      { validFrom: '2026-11', amountMinor: 0 },
      { validFrom: '2026-09', amountMinor: 600 },
      { validFrom: '2027-01', amountMinor: 700 },
    ]
    expect(
      ['2026-08', '2026-09', '2026-10', '2026-12', '2027-02'].map((month) =>
        amountIn(amounts, month),
      ),
    ).toEqual([0, 600, 600, 0, 700])
  })
})

describe('coverOf', () => {
  const categories = [
    { id: 'food', parentId: null },
    { id: 'out', parentId: 'food' },
    { id: 'shop', parentId: 'food' },
    { id: 'fun', parentId: null },
  ]
  const cover = (budgets: Record<string, string[]>) => {
    const of = coverOf(
      Object.entries(budgets).map(([id, categoryIds]) => ({ id, categoryIds })),
      categories,
    )
    return categories.map((c) => of(c.id))
  }

  it('gives a subcategory its own budget, or else its main category’s', () => {
    expect(cover({ a: ['food'] })).toEqual(['a', 'a', 'a', undefined])
    expect(cover({ a: ['food'], b: ['out', 'fun'] })).toEqual([
      'a',
      'b',
      'a',
      'b',
    ])
    expect(cover({ b: ['out'] })).toEqual([
      undefined,
      'b',
      undefined,
      undefined,
    ])
  })
})

describe('computeBudgets', () => {
  // The 26th of 30: 86.7 % of the month, so faster means over 94.7 %.
  const states = (budget: number, spent: number, today?: string) =>
    compute({ c: budget }, flow({ c: spent }), today).budgets[0]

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

  it('adds up the budgets, and keeps spending outside them apart', () => {
    const report = compute(
      { fun: 300_000, food: 1_600_000 },
      flow({ food: 1_396_000, fun: 346_000, gifts: 90_050 }),
    )
    expect(report.budgets.map((b) => b.id)).toEqual(['food', 'fun'])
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

  it('says when less is left than an even pace would leave', () => {
    const below = (spent: number, today: string) =>
      compute({ c: 30_000 }, flow({ c: spent }), today).belowPace
    // A thousand a day: exactly on it is not below.
    expect(below(10_000, '2026-11-10')).toBe(false)
    expect(below(10_001, '2026-11-10')).toBe(true)
    expect(below(0, '2026-11-01')).toBe(false)
    expect(below(30_000, '2026-11-30')).toBe(false)
    expect(compute({}, flow({ c: 5 })).belowPace).toBe(false)
  })

  it('adds up the categories of one budget, each spending once', () => {
    const in_: Record<string, string> = {
      food: 'a',
      shop: 'a',
      out: 'b',
      fun: 'b',
    }
    const report = computeBudgets(
      [
        { id: 'a', amountMinor: 700_000 },
        { id: 'b', amountMinor: 280_000 },
        { id: 'empty', amountMinor: 20_000 },
      ],
      (id) => in_[id],
      flow({ food: 20_000, shop: 410_000, out: 290_000, fun: 1, gifts: 5_000 }),
      '2026-11-26',
      1,
    )
    expect(report.budgets).toMatchObject([
      { id: 'a', spentCzk: 430_000, state: 'ok' },
      { id: 'b', spentCzk: 290_001, state: 'over' },
      { id: 'empty', spentCzk: 0, state: 'ok' },
    ])
    expect(report.total).toMatchObject({
      budgetCzk: 1_000_000,
      spentCzk: 720_001,
    })
    expect(report.otherCzk).toBe(5_000)
  })

  it('counts the days of a month that starts on a set day', () => {
    expect(compute({}, flow({ c: 5 }), '2026-12-07', 8)).toMatchObject({
      day: 30,
      days: 30,
      total: null,
      otherCzk: 5,
    })
    expect(compute({}, flow({}), '2026-11-08', 8)).toMatchObject({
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
  let out: string
  let fun: string
  const A = '00000000-0000-4000-8000-00000000000a'
  const B = '00000000-0000-4000-8000-00000000000b'

  beforeEach(async () => {
    ;({ db, cleanup } = await createTestDb())
    me = await createTestUser(db)
    const add = async (name: string, parentId?: string) =>
      (await createCategory(db, me, { kind: 'expense', name, parentId })).id
    food = await add('Jídlo')
    out = await add('Restaurace', food)
    fun = await add('Zábava')
  })
  afterEach(() => cleanup())

  const input = (
    categoryIds: string[],
    amountMinor = 100_000,
    rest: Partial<BudgetInput> = {},
  ): BudgetInput => ({
    name: 'Rozpočet',
    icon: 'cart',
    color: 'sage',
    categoryIds,
    amountMinor,
    ...rest,
  })
  const save = (id: string, ...rest: Parameters<typeof input>) =>
    saveBudget(db, me, '2026-11', id, input(...rest))
  /** What each budget has, by id. */
  const stored = async (userId = me) =>
    Object.fromEntries(
      (await listBudgets(db, userId)).map(({ id, ...b }) => [
        id,
        { ...b, categoryIds: b.categoryIds.toSorted() },
      ]),
    )

  it('keep a name, a look and any categories, and are the same when repeated', async () => {
    const look = { name: ' Venku ', icon: 'cutlery', color: 'plum' } as const
    await save(A, [out, fun], 250_000, look)
    expect(await stored()).toEqual({
      [A]: {
        name: 'Venku',
        icon: 'cutlery',
        color: 'plum',
        categoryIds: [out, fun].toSorted(),
        amounts: [{ validFrom: '2026-11', amountMinor: 250_000 }],
      },
    })
    expect(await save(A, [fun, out], 250_000, look)).toBeNull()
  })

  it('change the amount from the month on, keep earlier ones, and can be undone', async () => {
    await saveBudget(db, me, '2026-10', A, input([food], 600_000))
    const first = await stored()
    const undo = await save(A, [food], 700_000)
    await save(A, [food], 800_000)
    expect((await stored())[A].amounts).toEqual([
      { validFrom: '2026-10', amountMinor: 600_000 },
      { validFrom: '2026-11', amountMinor: 800_000 },
    ])
    await restoreBudgets(db, me, undo!)
    expect(await stored()).toEqual(first)

    // Undoing the one that created it removes it.
    const created = await save(B, [fun])
    await restoreBudgets(db, me, created!)
    expect(await stored()).toEqual(first)
  })

  it('take a category from another budget, and give it back on undo', async () => {
    await save(A, [food, fun])
    await save(B, [out])
    const before = await stored()
    const undo = await save(B, [out, fun])
    expect((await stored())[A].categoryIds).toEqual([food])
    expect((await stored())[B].categoryIds).toEqual([out, fun].toSorted())
    await restoreBudgets(db, me, undo!)
    expect(await stored()).toEqual(before)

    // A subcategory chosen beside its main one leaves its budget, which stays without any.
    await save(A, [food, out])
    expect((await stored())[A].categoryIds).toEqual([food])
    expect((await stored())[B]).toMatchObject({ categoryIds: [] })
    const active = activeBudgets(
      await listBudgets(db, me),
      await listCategories(db, me),
      '2026-11',
    )
    expect(active.map((b) => b.id).sort()).toEqual([A, B])
  })

  it('delete with their past, and come back whole', async () => {
    await saveBudget(db, me, '2026-10', A, input([food], 600_000))
    await save(A, [food], 700_000)
    const before = await stored()
    const undo = await deleteBudget(db, me, A)
    expect(await stored()).toEqual({})
    await restoreBudgets(db, me, undo)
    expect(await stored()).toEqual(before)
  })

  it('drop an ended one when its last category goes', async () => {
    await restoreBudgets(db, me, [
      {
        id: A,
        budget: {
          ...input([fun]),
          id: A,
          amounts: [
            { validFrom: '2026-09', amountMinor: 5 },
            { validFrom: '2026-10', amountMinor: 0 },
          ],
        },
      },
    ])
    const before = await stored()
    const undo = await save(B, [fun])
    expect(Object.keys(await stored())).toEqual([B])
    await restoreBudgets(db, me, undo!)
    expect(await stored()).toEqual(before)
  })

  it('stop counting once all their categories are archived', async () => {
    await save(A, [food], 500_000)
    await save(B, [fun, out], 200_000)
    const report = async () => {
      const categories = await listCategories(db, me)
      const active = activeBudgets(
        await listBudgets(db, me),
        categories,
        '2026-11',
      )
      return computeBudgets(
        active,
        coverOf(active, categories),
        flow({ [food]: 10_000, [out]: 30_000, [fun]: 5_000 }),
        '2026-11-26',
        1,
      )
    }
    expect(await report()).toMatchObject({
      total: { budgetCzk: 700_000, spentCzk: 45_000 },
      otherCzk: 0,
    })
    // With its main one the subcategory is archived too, but its budget has another category.
    await updateCategory(db, me, food, { archived: true })
    expect(await report()).toMatchObject({
      total: { budgetCzk: 200_000, spentCzk: 35_000 },
      otherCzk: 10_000,
    })
    await updateCategory(db, me, fun, { archived: true })
    expect(await report()).toMatchObject({ total: null, otherCzk: 45_000 })
    await updateCategory(db, me, food, { archived: false })
    expect((await report()).total?.budgetCzk).toBe(700_000)
  })

  it('refuse what cannot be in a budget, and save nothing of it', async () => {
    const pay = await createCategory(db, me, { kind: 'income', name: 'Mzda' })
    const old = await createCategory(db, me, { kind: 'expense', name: 'Staré' })
    await save(A, [old.id, fun])
    await updateCategory(db, me, old.id, { archived: true })
    const before = await stored()
    for (const bad of [
      input([food, pay.id]),
      input([food, old.id]),
      input([food, 'nowhere']),
      input([]),
      input([food], 0),
      input([food], -100),
      input([food], 1.5),
      input([food], 1, { name: ' ' }),
      input([food], 1, { icon: 'nic' as 'cart' }),
      input([food], 1, { color: 'nic' as 'sage' }),
    ])
      await expect(saveBudget(db, me, '2026-11', B, bad)).rejects.toThrow()
    await expect(save('not-an-id', [food])).rejects.toThrow()
    expect(await stored()).toEqual(before)

    // Where it already is, an archived one stays, but not alone.
    await save(A, [old.id, fun], 5)
    expect((await stored())[A].categoryIds).toHaveLength(2)
    await expect(save(A, [old.id])).rejects.toThrow()
  })

  it("never touch another user's budgets or categories", async () => {
    const other = await createTestUser(db, 'Někdo jiný')
    const theirs = await createCategory(db, other, {
      kind: 'expense',
      name: 'Jídlo',
    })
    await save(A, [food], 500)
    const before = await stored()
    const [mine] = await listBudgets(db, me)
    const as = (id: string, categoryId: string) =>
      saveBudget(db, other, '2026-11', id, input([categoryId]))
    await expect(as(B, food)).rejects.toThrow('not found')
    await expect(as(A, theirs.id)).rejects.toThrow('not found')
    await expect(deleteBudget(db, other, A)).rejects.toThrow('not found')
    // Neither a deletion nor a budget of theirs that an undo is made to name.
    await restoreBudgets(db, other, [{ id: A, budget: null }])
    for (const id of [A, B])
      await expect(
        restoreBudgets(db, other, [{ id, budget: { ...mine, id } }]),
      ).rejects.toThrow('not found')
    expect(await stored(other)).toEqual({})
    expect(await stored()).toEqual(before)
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
    const report = compute({ [food]: 25_254 }, month, '2026-11-10', 8)
    expect(report.budgets[0]).toMatchObject({
      spentCzk: 25_255,
      state: 'over',
    })
    // The 8th, 9th and 10th, after the start.
    expect(
      spentByDay(
        report,
        (id) => (id === food ? 'c' : undefined),
        await listAccounts(db, me),
        await listTransactions(db, me),
        await loadRateBook(db),
        8,
      ),
    ).toEqual([0, 0, 25_255, 25_255])
  })

  it('follows the spending in budgets day by day, up to what the total says', async () => {
    const account = (name: string, currency: 'CZK' | 'EUR') =>
      createAccount(db, me, {
        name,
        type: 'checking',
        currency,
        openedOn: '2026-01-01',
      })
    const crowns = await account('Běžný', 'CZK')
    const euros = await account('Cesty', 'EUR')
    const spend = (
      date: string,
      amountMinor: number,
      categoryId: string,
      accountId = crowns.id,
    ) =>
      createTransaction(db, me, crypto.randomUUID(), {
        kind: 'expense',
        date,
        accountId,
        amountMinor,
        categoryId,
      })
    await spend('2026-10-31', 1, food)
    await spend('2026-11-01', 100, food)
    await spend('2026-11-03', 20, out)
    await spend('2026-11-03', 3, food)
    await spend('2026-11-04', 5_000, fun)
    // No rate is known, so it is left out of the total too.
    await spend('2026-11-04', 700, food, euros.id)
    // Entered ahead: the total has it already.
    await spend('2026-11-20', 4_000, food)
    await spend('2026-12-01', 9, food)

    const accounts = await listAccounts(db, me)
    const transactions = await listTransactions(db, me)
    const book = await loadRateBook(db)
    const cover = coverOf(
      [{ id: 'a', categoryIds: [food] }],
      await listCategories(db, me),
    )
    const [month] = computeMonthlyFlows(
      accounts,
      transactions,
      book,
      ['2026-11'],
      1,
    )
    const report = computeBudgets(
      [{ id: 'a', amountMinor: 10_000 }],
      cover,
      month,
      '2026-11-05',
      1,
    )
    const days = spentByDay(report, cover, accounts, transactions, book, 1)
    expect(days).toEqual([0, 100, 100, 123, 123, 4_123])
    expect(days.at(-1)).toBe(report.total?.spentCzk)
    expect(report.missingRate).toBe(true)
  })
})

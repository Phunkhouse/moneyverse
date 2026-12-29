import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Db } from '../db/client.ts'
import { forecast, forecastCost } from '../db/schema.ts'
import { createTestDb, createTestUser } from '../test/database.ts'
import {
  computeForecast,
  costOf,
  deleteForecast,
  listForecasts,
  restoreForecast,
  roundsOf,
  saveForecast,
  type ForecastInput,
} from './forecasts.ts'
import { createCategory, updateCategory, type Transaction } from './ledger.ts'
import { RateBook } from './rates.ts'
import { addDays } from './calendar.ts'
import type { Currency } from './types.ts'

// Invented data only (public repository).
const TODAY = '2026-12-21'

describe('roundsOf', () => {
  const rounds = (
    startsOn: string,
    months: number,
    repeats: boolean,
    today = TODAY,
  ) => roundsOf({ startsOn, months, repeats }, today)

  it('has one round without repeating, also before its start and after its end', () => {
    const only = [{ from: '2026-01-15', to: '2026-04-14' }]
    for (const today of ['2025-12-01', '2026-02-01', '2026-12-21'])
      expect(rounds('2026-01-15', 3, false, today)).toEqual(only)
    expect(rounds('2026-01-15', 3, true, '2025-12-01')).toEqual(only)
  })

  it('starts the next round the day after the last one', () => {
    expect(rounds('2026-01-15', 3, true, '2026-04-14')).toHaveLength(1)
    expect(rounds('2026-01-15', 3, true, '2026-04-15')).toEqual([
      { from: '2026-01-15', to: '2026-04-14' },
      { from: '2026-04-15', to: '2026-07-14' },
    ])
  })

  it('returns to the 31st after a shorter month', () => {
    expect(rounds('2026-01-31', 1, true, '2026-04-01')).toEqual([
      { from: '2026-01-31', to: '2026-02-27' },
      { from: '2026-02-28', to: '2026-03-30' },
      { from: '2026-03-31', to: '2026-04-29' },
    ])
  })

  it('ends with the round it was stopped in, however much later', () => {
    const stopped = (stoppedOn: string, today: string) =>
      roundsOf(
        { startsOn: '2026-01-31', months: 1, repeats: false, stoppedOn },
        today,
      ).map((r) => r.to)
    const two = ['2026-02-27', '2026-03-30']
    expect(stopped('2026-02-28', '2026-03-01')).toEqual(two)
    expect(stopped('2026-03-30', '2028-01-01')).toEqual(two)
    expect(stopped('2026-02-27', '2028-01-01')).toEqual(['2026-02-27'])
    // Before the start, and a day still ahead: no round is made up.
    expect(stopped('2025-01-01', '2028-01-01')).toEqual(['2026-02-27'])
    expect(stopped('2099-01-01', '2026-03-01')).toEqual(two)
  })

  it('covers a leap day', () => {
    expect(rounds('2027-02-28', 12, true, '2028-02-29')).toEqual([
      { from: '2027-02-28', to: '2028-02-27' },
      { from: '2028-02-28', to: '2029-02-27' },
    ])
    expect(rounds('2028-02-29', 12, false)).toEqual([
      { from: '2028-02-29', to: '2029-02-27' },
    ])
  })
})

describe('costOf', () => {
  it('is the cost of the round’s first day, or the first one before it', () => {
    const costs = [
      { validFrom: '2026-07-01', amountMinor: 200 },
      { validFrom: '2026-01-01', amountMinor: 100 },
    ]
    const at = (from: string) => costOf(costs, { from, to: '2099-01-01' })
    expect(at('2025-01-01')).toBe(100)
    expect(at('2026-06-30')).toBe(100)
    expect(at('2026-07-01')).toBe(200)
  })
})

describe('computeForecast', () => {
  type Spent = { date: string; crowns: number } & Partial<Transaction>
  const tx = ({ date, crowns, ...rest }: Spent) =>
    ({
      kind: 'expense',
      date,
      accountId: 'czk',
      amountMinor: Math.round(crowns * 100),
      categoryId: 'tickets',
      ...rest,
    }) as Transaction
  const accounts: { id: string; currency: Currency }[] = [
    { id: 'czk', currency: 'CZK' },
    { id: 'eur', currency: 'EUR' },
  ]
  const categories = [
    { id: 'travel', parentId: null },
    { id: 'tickets', parentId: 'travel' },
    { id: 'taxi', parentId: 'travel' },
    { id: 'food', parentId: null },
  ]
  const noRates = new RateBook([], new Map())
  /** 2026, 365 days, against 3 650 Kč unless changed. */
  const compute = (
    today: string,
    spent: Spent[],
    {
      crowns = 3_650,
      startsOn = '2026-01-01',
      months = 12,
      categoryId = 'tickets',
      book = noRates,
    } = {},
  ) => {
    const forecast = { startsOn, months, repeats: false }
    return computeForecast(
      {
        categoryId,
        costs: [{ validFrom: startsOn, amountMinor: crowns * 100 }],
      },
      roundsOf(forecast, today).at(-1)!,
      today,
      { categories, accounts, transactions: spent.map(tx), book },
    )
  }
  /** The same amount every day from the start, `count` times. */
  const daily = (count: number, crowns: number, from = '2026-01-01') =>
    Array.from({ length: count }, (_, i) => ({
      date: addDays(from, i),
      crowns,
    }))

  it('forecasts an even pace exactly, with no range', () => {
    // Day 100 of 365 at 8 Kč a day: 2 920 Kč, to 50 Kč.
    const report = compute('2026-04-10', daily(100, 8))
    expect(report).toMatchObject({
      day: 100,
      days: 365,
      finished: false,
      state: 'on_track',
      costCzk: 365_000,
      spentCzk: 80_000,
      paceCzk: 24_320,
      breakEvenCzk: 30_400,
      likely: { czk: 290_000, lowCzk: 290_000, highCzk: 290_000 },
      estimated: false,
      missingRate: false,
    })
    expect(report.spentByDay).toHaveLength(101)
    expect(report.spentByDay.slice(0, 3)).toEqual([0, 800, 1_600])
    expect(report.spentByDay.at(-1)).toBe(report.spentCzk)
  })

  it('takes the range from the slowest and the fastest third', () => {
    // Days 1 to 30, 31 to 60 and 61 to 90 at 5, 20 and 11 Kč a day; 275 days left.
    const spent = [
      ...daily(30, 5),
      ...daily(30, 20, '2026-01-31'),
      ...daily(30, 11, '2026-03-02'),
    ]
    expect(compute('2026-03-31', spent)).toMatchObject({
      day: 90,
      spentCzk: 108_000,
      // 1 080 + 275 × 12, × 5 and × 20.
      likely: { czk: 440_000, lowCzk: 245_000, highCzk: 660_000 },
      state: 'too_close',
    })
  })

  it('changes its mind exactly at the cost', () => {
    // Even at 10 Kč a day, so the range is one amount: 3 650 Kč.
    const state = (crowns: number) =>
      compute('2026-04-10', daily(100, 10), { crowns }).state
    expect(state(3_650.01)).toBe('on_track')
    expect(state(3_650)).toBe('too_close')
    expect(state(3_649.99)).toBe('not_working_out')
    // Reached before the end.
    expect(state(1_000.01)).toBe('not_working_out')
    expect(state(1_000)).toBe('not_paid_off')
  })

  it('says it is too early for 30 days, then forecasts', () => {
    const spent = daily(30, 1)
    const before = compute('2026-01-30', spent)
    expect(before).toMatchObject({
      day: 30,
      state: 'too_early',
      likely: null,
      forecastFrom: '2026-01-31',
    })
    expect(compute('2026-01-31', spent)).toMatchObject({
      day: 31,
      state: 'on_track',
    })
    // Over the cost at once is certain, however early.
    expect(
      compute('2026-01-02', [{ date: '2026-01-02', crowns: 3_650 }]),
    ).toMatchObject({ state: 'not_paid_off', likely: null })
  })

  it('waits a sixth of a short period, but at least 14 days', () => {
    const from = (months: number) =>
      compute('2026-01-01', [], { months }).forecastFrom
    expect(from(1)).toBe('2026-01-15')
    expect(from(2)).toBe('2026-01-15')
    // 120 and 151 days.
    expect(from(4)).toBe('2026-01-21')
    expect(from(5)).toBe('2026-01-26')
    expect(from(6)).toBe('2026-01-31')
    expect(from(24)).toBe('2026-01-31')
  })

  it('lowers the pace over a long stretch without purchases', () => {
    const spent = daily(30, 20)
    const report = (today: string) => compute(today, spent)
    const [soon, later] = [report('2026-02-09'), report('2026-07-19')]
    expect(soon).toMatchObject({ day: 40, paceCzk: 45_600 })
    expect(later).toMatchObject({ day: 200, paceCzk: 9_120 })
    expect(later.likely!.czk).toBeLessThan(soon.likely!.czk)
    // Nothing in the last third, so it may end where it is.
    expect(later.likely!.lowCzk).toBe(60_000)
  })

  it('works without any purchase', () => {
    expect(compute('2026-06-01', [])).toMatchObject({
      state: 'on_track',
      spentCzk: 0,
      paceCzk: 0,
      likely: { czk: 0, lowCzk: 0, highCzk: 0 },
    })
    expect(compute('2027-01-01', [])).toMatchObject({
      state: 'paid_off',
      spentCzk: 0,
    })
  })

  it('gives its verdict the day after the last one, on exact amounts', () => {
    const spent = [{ date: '2026-12-31', crowns: 3_649.99 }]
    expect(compute('2026-12-31', spent)).toMatchObject({
      day: 365,
      finished: false,
      state: 'on_track',
      // The rounded 3 650 Kč.
      likely: { czk: 365_000 },
    })
    const after = compute('2027-01-01', spent)
    expect(after).toMatchObject({
      day: 365,
      finished: true,
      state: 'paid_off',
      spentCzk: 364_999,
      likely: null,
    })
    expect(after.spentByDay).toHaveLength(366)
    expect(
      compute('2027-01-01', [{ date: '2026-12-31', crowns: 3_650 }]).state,
    ).toBe('not_paid_off')
  })

  it('starts on its first day, and has nothing before it', () => {
    const spent = [
      { date: '2025-12-31', crowns: 500 },
      { date: '2026-01-01', crowns: 40 },
      { date: '2027-01-01', crowns: 500 },
    ]
    expect(compute('2025-12-31', spent)).toMatchObject({
      day: 0,
      state: 'too_early',
      spentCzk: 0,
      spentByDay: [0],
      paceCzk: 0,
    })
    expect(compute('2026-01-01', spent)).toMatchObject({
      day: 1,
      spentByDay: [0, 4_000],
    })
    expect(compute('2027-02-01', spent).spentCzk).toBe(4_000)
  })

  it('counts the days of a start on the 31st, a leap year and one month', () => {
    const days = (startsOn: string, months: number) =>
      compute('2028-01-01', [], { startsOn, months }).days
    expect(days('2027-10-31', 4)).toBe(121)
    expect(days('2028-01-01', 12)).toBe(366)
    expect(days('2028-01-31', 1)).toBe(29)
    expect(days('2027-01-31', 1)).toBe(28)
  })

  it('never forecasts less than what is already spent', () => {
    // 1 220 Kč would round down to 1 200 Kč.
    expect(
      compute('2026-12-31', [{ date: '2026-01-05', crowns: 1_220 }]).likely,
    ).toEqual({ czk: 122_000, lowCzk: 122_000, highCzk: 122_000 })
  })

  it('follows a main category with its subcategories, and only spending', () => {
    const spent = [
      { date: '2026-01-05', crowns: 1, categoryId: 'travel' },
      { date: '2026-01-05', crowns: 2, categoryId: 'tickets' },
      { date: '2026-01-05', crowns: 4, categoryId: 'taxi' },
      { date: '2026-01-05', crowns: 8, categoryId: 'food' },
      // A refund is an income in this ledger, so it does not lower the spending.
      { date: '2026-01-06', crowns: 2, kind: 'income' as const },
      { date: '2026-01-06', crowns: 9, kind: 'transfer' as const },
    ]
    const of = (categoryId: string) =>
      compute('2026-01-10', spent, { categoryId }).spentCzk
    expect(of('travel')).toBe(700)
    expect(of('tickets')).toBe(200)
  })

  it('counts an entry dated ahead today, as budgets do', () => {
    const { spentByDay } = compute('2026-01-02', [
      { date: '2026-01-20', crowns: 30 },
    ])
    expect(spentByDay).toEqual([0, 0, 3_000])
  })

  it('converts at the day’s rate, and says when one is missing', () => {
    const spent = [
      { date: '2026-01-05', crowns: 10.1, accountId: 'eur' },
      { date: '2026-01-06', crowns: 5 },
    ]
    const book = new RateBook(
      [
        {
          validFor: '2026-01-05',
          currency: 'EUR',
          amount: 1,
          rateMilli: 25_005,
        },
      ],
      new Map([['2026-01-05', '2026-01-05']]),
    )
    // 10.10 € × 25.005 = 252.5505 Kč, and 5 Kč.
    expect(compute('2026-01-10', spent, { book })).toMatchObject({
      spentCzk: 25_755,
      estimated: false,
      missingRate: false,
    })
    expect(
      compute('2026-01-10', [{ ...spent[0], date: '2026-01-07' }], { book }),
    ).toMatchObject({ spentCzk: 25_255, estimated: true })
    expect(compute('2026-01-10', spent)).toMatchObject({
      spentCzk: 500,
      missingRate: true,
    })
  })
})

describe('saved forecasts', () => {
  let db: Db
  let cleanup: () => Promise<void>
  let me: string
  let other: string
  let tickets: string
  const id = '11111111-1111-4111-8111-111111111111'
  const input = (change: Partial<ForecastInput> = {}): ForecastInput => ({
    name: 'Jednotlivé jízdenky',
    categoryId: tickets,
    comparedWith: 'Roční kupón',
    startsOn: '2026-01-01',
    months: 6,
    repeats: true,
    costMinor: 365_000,
    ...change,
  })
  const save = (change?: Partial<ForecastInput>, today = TODAY) =>
    saveForecast(db, me, today, id, input(change))
  const expense = async (userId: string, name: string) =>
    (await createCategory(db, userId, { kind: 'expense', name })).id

  beforeEach(async () => {
    ;({ db, cleanup } = await createTestDb())
    me = await createTestUser(db, 'Já')
    other = await createTestUser(db, 'Někdo jiný')
    tickets = await expense(me, 'Jízdenky')
  })
  afterEach(() => cleanup())

  it('saves one, and a repeated save changes nothing', async () => {
    expect(await save()).toEqual({ id, forecast: null })
    expect(await save()).toBeNull()
    const { costMinor, ...fields } = input()
    expect(await listForecasts(db, me)).toEqual([
      {
        id,
        ...fields,
        stoppedOn: null,
        costs: [{ validFrom: '2026-01-01', amountMinor: costMinor }],
      },
    ])
  })

  it('keeps the cost of finished rounds when it changes', async () => {
    await save()
    await save({ costMinor: 400_000 })
    // Corrected again within the same round.
    await save({ costMinor: 420_000 })
    const [saved] = await listForecasts(db, me)
    const rounds = roundsOf(saved, TODAY)
    expect(rounds.map((r) => costOf(saved.costs, r))).toEqual([
      365_000, 420_000,
    ])
    expect(saved.costs).toHaveLength(2)
  })

  it('changes the cost of the last round of one that does not repeat', async () => {
    await save({ repeats: false })
    await save({ repeats: false, costMinor: 400_000 })
    const [saved] = await listForecasts(db, me)
    expect(saved.costs).toEqual([
      { validFrom: '2026-01-01', amountMinor: 400_000 },
    ])
  })

  it('keeps finished rounds’ cost when it starts repeating later', async () => {
    await save({ repeats: false })
    await save({ repeats: true, costMinor: 400_000 })
    const [saved] = await listForecasts(db, me)
    expect(roundsOf(saved, TODAY).map((r) => costOf(saved.costs, r))).toEqual([
      365_000, 400_000,
    ])
  })

  it('finishes the round it is stopped in, and keeps those before it', async () => {
    const ends = async (today: string) =>
      roundsOf((await listForecasts(db, me))[0], today).map((r) => r.to)
    const both = ['2026-06-30', '2026-12-31']
    await save()
    const stop = await save({ repeats: false })
    expect(await ends('2028-01-01')).toEqual(both)
    // Another change much later leaves the last round where it was.
    await save({ repeats: false, name: 'Jinak' }, '2028-01-01')
    expect(await ends('2028-01-01')).toEqual(both)
    // Undone or switched on again, it goes on.
    await save({ repeats: true }, '2027-02-01')
    expect(await ends('2027-02-01')).toEqual([...both, '2027-06-30'])
    await restoreForecast(db, me, stop!)
    expect(await ends('2027-02-01')).toHaveLength(3)
  })

  it('has one round when it is stopped in the first', async () => {
    await save({}, '2026-03-01')
    await save({ repeats: false }, '2026-03-01')
    const [saved] = await listForecasts(db, me)
    expect(saved.stoppedOn).toBeNull()
    expect(roundsOf(saved, TODAY)).toHaveLength(1)
  })

  it('undoes a new one, a change and a deletion', async () => {
    const created = await save()
    await restoreForecast(db, me, created!)
    expect(await listForecasts(db, me)).toEqual([])

    await save()
    const before = await listForecasts(db, me)
    const changed = await save({ name: 'Jinak', costMinor: 1, months: 3 })
    await restoreForecast(db, me, changed!)
    expect(await listForecasts(db, me)).toEqual(before)

    const deleted = await deleteForecast(db, me, id)
    expect(await listForecasts(db, me)).toEqual([])
    expect(await db.select().from(forecastCost)).toEqual([])
    await restoreForecast(db, me, deleted)
    expect(await listForecasts(db, me)).toEqual(before)
  })

  it('refuses values the form would not send', async () => {
    for (const change of [
      { name: ' ' },
      { name: 'a'.repeat(41) },
      { comparedWith: '' },
      { comparedWith: 'a'.repeat(19) },
      { costMinor: 0 },
      { costMinor: -1 },
      { costMinor: 1.5 },
      { costMinor: 1_000_000_000 },
      { months: 0 },
      { months: 25 },
      { months: 1.5 },
      { startsOn: '2026-02-30' },
      { repeats: 'yes' as never },
    ])
      await expect(save(change), JSON.stringify(change)).rejects.toMatchObject({
        code: 'INVALID',
      })
    await expect(
      saveForecast(db, me, TODAY, 'x', input()),
    ).rejects.toMatchObject({ code: 'INVALID' })
    expect(await listForecasts(db, me)).toEqual([])
  })

  it('refuses an income, archived or unknown category', async () => {
    const salary = await createCategory(db, me, {
      kind: 'income',
      name: 'Mzda',
    })
    const old = await expense(me, 'Staré')
    await updateCategory(db, me, old, { archived: true })
    for (const categoryId of [salary.id, old])
      await expect(save({ categoryId })).rejects.toMatchObject({
        code: 'INVALID',
      })
    await expect(save({ categoryId: 'nowhere' })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })

  it('stays editable once its category is archived', async () => {
    await save()
    await updateCategory(db, me, tickets, { archived: true })
    await save({ name: 'Nový název' })
    const deleted = await deleteForecast(db, me, id)
    await restoreForecast(db, me, deleted)
    expect((await listForecasts(db, me))[0].name).toBe('Nový název')
  })

  it('keeps one user out of another’s', async () => {
    await save()
    const mine = await listForecasts(db, me)
    const theirs = await expense(other, 'Jízdenky')
    const notFound = { code: 'NOT_FOUND' }
    expect(await listForecasts(db, other)).toEqual([])
    await expect(
      saveForecast(db, other, TODAY, id, input({ categoryId: theirs })),
    ).rejects.toMatchObject(notFound)
    await expect(deleteForecast(db, other, id)).rejects.toMatchObject(notFound)
    await restoreForecast(db, other, { id, forecast: null })
    await expect(
      restoreForecast(db, other, {
        id,
        forecast: { ...mine[0], categoryId: theirs },
      }),
    ).rejects.toMatchObject(notFound)
    await expect(save({ categoryId: theirs })).rejects.toMatchObject(notFound)
    expect(await listForecasts(db, me)).toEqual(mine)
  })

  it('is refused by the database too', async () => {
    const theirs = await expense(other, 'Jízdenky')
    const salary = await createCategory(db, me, {
      kind: 'income',
      name: 'Mzda',
    })
    const row = {
      id,
      userId: me,
      name: 'x',
      categoryId: tickets,
      comparedWith: 'y',
      startsOn: '2026-01-01',
      months: 6,
    }
    for (const change of [
      { categoryId: theirs },
      { categoryId: salary.id },
      { months: 0 },
      { months: 25 },
    ])
      await expect(
        db.insert(forecast).values({ ...row, ...change }),
        JSON.stringify(change),
      ).rejects.toThrow()
    await db.insert(forecast).values(row)
    const cost = { forecastId: id, userId: me, validFrom: '2026-01-01' }
    for (const change of [
      { amountMinor: 0 },
      { amountMinor: 1, userId: other },
    ])
      await expect(
        db.insert(forecastCost).values({ ...cost, ...change }),
      ).rejects.toThrow()
    await db.delete(forecast).where(eq(forecast.id, id))
  })
})

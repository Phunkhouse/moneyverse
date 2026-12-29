import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Db } from '../db/client.ts'
import { forecast, forecastCost } from '../db/schema.ts'
import { createTestDb, createTestUser } from '../test/database.ts'
import {
  costOf,
  deleteForecast,
  listForecasts,
  restoreForecast,
  roundsOf,
  saveForecast,
  type ForecastInput,
} from './forecasts.ts'
import { createCategory, updateCategory } from './ledger.ts'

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

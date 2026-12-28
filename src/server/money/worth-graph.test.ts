import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Db } from '../db/client.ts'
import { exchangeRate, exchangeRateDay } from '../db/schema.ts'
import { createTestDb, createTestUser } from '../test/database.ts'
import { addDays, monthsBefore } from './calendar.ts'
import { displayIn } from './display.ts'
import {
  createAccount,
  createCategory,
  createTransaction,
  listTransactions,
  setMonthValue,
  updateAccount,
  type NewAccount,
} from './ledger.ts'
import { loadRateBook } from './rates.ts'
import { computeNetWorth, countedAccounts, netWorthChange } from './reports.ts'
import { monthEndBalances } from '../test/reports.ts'
import { CALENDAR_MONTH, type Currency } from './types.ts'
import {
  pointDays,
  worthByMonth,
  worthGraph,
  worthPeriods,
} from './worth-graph.ts'

// Invented data only.
let db: Db
let cleanup: () => Promise<void>
let me: string
beforeEach(async () => {
  ;({ db, cleanup } = await createTestDb())
  me = await createTestUser(db)
})
afterEach(() => cleanup())

const TODAY = '2026-11-20'

const account = (
  type: NewAccount['type'],
  openingBalanceMinor: number,
  openedOn: string,
  currency: Currency = 'CZK',
) =>
  createAccount(db, me, {
    name: `${type} ${openedOn} ${currency}`,
    type,
    currency,
    openingBalanceMinor,
    openedOn,
  })

async function rate(day: string, rateMilli: number) {
  await db
    .insert(exchangeRate)
    .values({ validFor: day, currency: 'EUR', amount: 1, rateMilli })
  await db.insert(exchangeRateDay).values({ day, validFor: day })
}

async function graph(
  from: string,
  to = TODAY,
  {
    shown = 'CZK',
    archived = false,
  }: { shown?: Currency; archived?: boolean } = {},
) {
  const series = countedAccounts(
    await monthEndBalances(db, me, {
      from: '2024-01',
      to: '2026-11',
      today: TODAY,
      monthStart: CALENDAR_MONTH,
    }),
    archived,
  )
  const book = await loadRateBook(db)
  const display = displayIn(shown, book, TODAY, CALENDAR_MONTH)
  return {
    graph: worthGraph(
      series,
      await listTransactions(db, me),
      { from, to, today: TODAY, monthStart: CALENDAR_MONTH },
      book,
      display,
    )!,
    now: display.inMonth(
      computeNetWorth(series, ['2026-11'])[0].totalCzk,
      '2026-11',
    ),
  }
}

describe('worthGraph', () => {
  it('has every account on every day, adding up to net worth in any currency', async () => {
    for (let i = 0; i <= 30; i++)
      await rate(addDays(TODAY, i - 30), 24_000 + i * 37)
    const bank = await account('checking', 1_000_033, '2026-10-01')
    const card = await account('credit_card', -33_333, '2026-10-01', 'EUR')
    await account('savings', 77_777, '2026-11-05', 'EUR')
    const fund = await account('managed_fund', 500_001, '2026-10-10')
    const old = await account('savings', 12_345, '2026-10-01')
    await setMonthValue(db, me, {
      accountId: fund.id,
      month: '2026-10',
      valueMinor: 511_111,
    })
    await updateAccount(db, me, old.id, { archived: true })
    const food = await createCategory(db, me, {
      kind: 'expense',
      name: 'Jídlo',
    })
    for (const [accountId, date] of [
      [bank.id, '2026-11-02'],
      [card.id, '2026-11-09'],
    ])
      await createTransaction(db, me, crypto.randomUUID(), {
        kind: 'expense',
        date,
        accountId,
        amountMinor: 4_321,
        categoryId: food.id,
      })
    for (const shown of ['CZK', 'EUR'] as const)
      for (const archived of [false, true]) {
        const { graph: g, now } = await graph('2026-10-21', TODAY, {
          shown,
          archived,
        })
        expect(g.days).toHaveLength(31)
        expect(g.accounts).toHaveLength(archived ? 5 : 4)
        g.days.forEach((_, i) =>
          expect(
            g.accounts.reduce((sum, a) => sum + (a.values[i] ?? 0), 0),
          ).toBe(g.total[i]),
        )
        expect(g.total.at(-1)).toBe(now)
        expect(
          g.accounts.find((a) => a.id === card.id)!.values[0],
        ).toBeLessThan(0)
      }
  })

  it('names an account opened inside the period, and what it opened with', async () => {
    await account('checking', 100_000, '2026-09-01')
    const saved = await account('savings', 50_000, '2026-11-18')
    const { graph: g } = await graph('2026-11-16')
    expect(g.total).toEqual([100_000, 100_000, 150_000, 150_000, 150_000])
    expect(g.accounts.find((a) => a.id === saved.id)!.values).toEqual([
      null,
      null,
      50_000,
      50_000,
      50_000,
    ])
    expect(g.added).toEqual([{ day: '2026-11-18', minor: 50_000 }])
    // What was there on the first day is not added.
    expect((await graph('2026-11-18')).graph.added).toEqual([])
    expect((await graph('2026-11-10', '2026-11-17')).graph.added).toEqual([])
  })

  it('counts an account that opens later this month from today', async () => {
    await account('checking', 100_000, '2026-11-18')
    await account('savings', 5_000, '2026-11-25')
    const { graph: g, now } = await graph('2026-11-18')
    expect(g.total).toEqual([100_000, 100_000, 105_000])
    expect(g.added).toEqual([{ day: TODAY, minor: 5_000 }])
    expect(now).toBe(105_000)
  })

  it('stays between the first account and today, with the ends in either order', async () => {
    await account('checking', 100_000, '2026-11-17')
    const all = ['2026-11-17', '2026-11-18', '2026-11-19', TODAY]
    expect((await graph('2020-01-01', '2030-01-01')).graph.days).toEqual(all)
    expect((await graph('2030-01-01', '2020-01-01')).graph.days).toEqual(all)
    expect((await graph(TODAY)).graph.days).toEqual([TODAY])
  })

  it('stacks savings, pensions, everyday and investments, and leaves out what has no rate', async () => {
    const [fund, bank, pension, savings] = [
      await account('managed_fund', 1_000, '2026-11-18'),
      await account('checking', 2_000, '2026-11-18'),
      await account('retirement', 3_000, '2026-11-18'),
      await account('savings', 4_000, '2026-11-18'),
    ]
    const euros = await account('checking', 9_000, '2026-11-18', 'EUR')
    const { graph: g } = await graph('2026-11-18')
    expect(g.accounts.map((a) => a.id).filter((id) => id !== euros.id)).toEqual(
      [savings.id, pension.id, bank.id, fund.id],
    )
    expect(g.accounts.find((a) => a.id === euros.id)!.values).toEqual([
      null,
      null,
      null,
    ])
    expect(g.total).toEqual([10_000, 10_000, 10_000])
    expect(g.missingRate).toBe(true)
  })

  it('is nothing without an account', async () => {
    expect((await graph('2026-11-01')).graph).toBeNull()
  })
})

describe('worthByMonth', () => {
  async function change({
    shown = 'CZK',
    archived = false,
  }: { shown?: Currency; archived?: boolean } = {}) {
    const book = await loadRateBook(db)
    const history = worthByMonth(
      countedAccounts(
        await monthEndBalances(db, me, {
          from: '2026-10',
          to: '2026-11',
          today: TODAY,
          monthStart: CALENDAR_MONTH,
        }),
        archived,
      ),
      ['2026-10', '2026-11'],
      { today: TODAY, monthStart: CALENDAR_MONTH },
      book,
      displayIn(shown, book, TODAY, CALENDAR_MONTH),
    )
    return {
      added: history.map((m) => m.added),
      tenths: netWorthChange(history, 1)?.tenths,
    }
  }
  const spend = async (accountId: string, amountMinor: number) => {
    const { id } = await createCategory(db, me, {
      kind: 'expense',
      name: `Jídlo ${amountMinor}`,
    })
    await createTransaction(db, me, crypto.randomUUID(), {
      kind: 'expense',
      date: '2026-11-19',
      accountId,
      amountMinor,
      categoryId: id,
    })
  }

  it('counts only what happened to a new account after its opening', async () => {
    await account('checking', 100_000, '2026-10-01')
    const saved = await account('savings', 50_000, '2026-11-18')
    expect(await change()).toEqual({ added: [100_000, 50_000], tenths: 0 })
    await spend(saved.id, 2_000)
    expect((await change()).tenths).toBe(-20)
  })

  it('does not take a debt that was there before for a loss', async () => {
    await account('checking', 100_000, '2026-10-01')
    const card = await account('credit_card', -30_000, '2026-11-18')
    expect(await change()).toEqual({ added: [100_000, -30_000], tenths: 0 })
    await spend(card.id, 1_000)
    expect((await change()).tenths).toBe(-10)
  })

  it('takes a new account in another currency at its opening day’s rate', async () => {
    await rate('2026-10-31', 25_000)
    await rate('2026-11-18', 25_000)
    await rate(TODAY, 26_000)
    await account('checking', 100_000, '2026-10-01')
    await account('savings', 1_000, '2026-11-18', 'EUR')
    // €10 opened as 250 Kč and is 260 Kč today: only those 10 Kč are a change.
    expect(await change()).toEqual({ added: [100_000, 25_000], tenths: 10 })
    expect((await change({ shown: 'EUR' })).added[1]).toBe(1_000)
  })

  it('leaves out a new account that is archived, unless archived ones count', async () => {
    await account('checking', 100_000, '2026-10-01')
    const old = await account('savings', 50_000, '2026-11-18')
    await updateAccount(db, me, old.id, { archived: true })
    expect(await change()).toEqual({ added: [100_000, 0], tenths: 0 })
    expect(await change({ archived: true })).toEqual({
      added: [100_000, 50_000],
      tenths: 0,
    })
  })

  it('counts an account that opens later this month from today', async () => {
    await account('checking', 100_000, '2026-10-01')
    await account('savings', 5_000, '2026-11-25')
    expect(await change()).toEqual({ added: [100_000, 5_000], tenths: 0 })
  })
})

describe('pointDays', () => {
  it.each([
    ['2026-08-25', '2026-11-25', 1, 93],
    ['2025-11-25', '2026-11-25', 7, 54],
    ['2024-11-25', '2026-11-25', 14, 54],
  ])('from %s to %s has a point every %i days', (from, to, step, count) => {
    const days = pointDays(from, to)
    expect(days).toHaveLength(count)
    expect(days[0]).toBe(from)
    expect(days.at(-1)).toBe(to)
    expect(days.at(-2)).toBe(addDays(to, -step))
    expect(new Set(days).size).toBe(count)
  })
})

describe('worthPeriods', () => {
  it('has a period only with that much history', () => {
    const periods = worthPeriods('2026-05-20', '2026-11-20')
    expect(periods[6]).toEqual({ from: '2026-05-20', whole: true })
    expect(periods[12]).toEqual({ from: '2026-05-20', whole: false })
    expect(periods.all.from).toBe('2026-05-20')
  })

  it('goes back to the same day, or a shorter month’s last one', () => {
    expect(monthsBefore('2026-12-25', 3)).toBe('2026-09-25')
    expect(monthsBefore('2026-05-31', 3)).toBe('2026-02-28')
    expect(monthsBefore('2026-01-15', 1)).toBe('2025-12-15')
  })
})

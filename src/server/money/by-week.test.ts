import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Db } from '../db/client.ts'
import { exchangeRate, exchangeRateDay } from '../db/schema.ts'
import { createTestDb, createTestUser } from '../test/database.ts'
import { netWorthByWeek, WEEKS } from './by-week.ts'
import { displayIn } from './display.ts'
import {
  createAccount,
  createCategory,
  createTransaction,
  listTransactions,
  setMonthValue,
  type NewAccount,
} from './ledger.ts'
import { loadRateBook } from './rates.ts'
import { computeNetWorth } from './reports.ts'
import { monthEndBalances } from '../test/reports.ts'
import { CALENDAR_MONTH, type Currency } from './types.ts'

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

async function weeks(shown: Currency = 'CZK') {
  const series = await monthEndBalances(db, me, {
    from: '2025-01',
    to: '2026-11',
    today: TODAY,
    monthStart: CALENDAR_MONTH,
  })
  const book = await loadRateBook(db)
  const display = displayIn(shown, book, TODAY, CALENDAR_MONTH)
  return {
    line: netWorthByWeek(
      series,
      await listTransactions(db, me),
      { today: TODAY, monthStart: CALENDAR_MONTH },
      book,
      display,
    ),
    total: display.inMonth(
      computeNetWorth(series, ['2026-11'])[0].totalCzk,
      '2026-11',
    ),
  }
}

describe('netWorthByWeek', () => {
  it('has the balance on every seventh day up to today, from the first account on', async () => {
    const bank = await account('checking', 100_000, '2026-10-25')
    await account('savings', 50_000, '2026-11-10')
    const food = await createCategory(db, me, {
      kind: 'expense',
      name: 'Jídlo',
    })
    for (const date of ['2026-11-06', '2026-11-07', '2026-11-25'])
      await createTransaction(db, me, crypto.randomUUID(), {
        kind: 'expense',
        date,
        accountId: bank.id,
        amountMinor: 1_000,
        categoryId: food.id,
      })
    // 30 October, then 6, 13 and 20 November.
    expect((await weeks()).line).toEqual([100_000, 99_000, 148_000, 148_000])
  })

  it('goes back 52 weeks at most', async () => {
    await account('checking', 100_000, '2025-01-01')
    expect((await weeks()).line).toHaveLength(WEEKS + 1)
  })

  it('moves an investment evenly from one month’s value to the next', async () => {
    const fund = await account('managed_fund', 100_000, '2026-09-30')
    // The end of October, 31 days later; November has none, so it is carried.
    await setMonthValue(db, me, {
      accountId: fund.id,
      month: '2026-10',
      valueMinor: 131_000,
    })
    // 2, 9, 16, 23 and 30 October, then November.
    expect((await weeks()).line).toEqual([
      102_000, 109_000, 116_000, 123_000, 130_000, 131_000, 131_000, 131_000,
    ])
  })

  it('has each day at its own rate, and ends at net worth as shown', async () => {
    await rate('2026-11-06', 24_000)
    await rate('2026-11-13', 24_500)
    await rate(TODAY, 25_333)
    await account('checking', 10_001, '2026-11-06', 'EUR')
    await account('credit_card', -3_333, '2026-11-06', 'EUR')
    await account('retirement', 77_777, '2026-11-06')
    const { line, total } = await weeks()
    expect(line).toEqual([
      240_024 - 79_992 + 77_777,
      245_025 - 81_659 + 77_777,
      total,
    ])
    const inEuros = await weeks('EUR')
    expect(inEuros.line.at(-1)).toBe(inEuros.total)
  })

  it('leaves out an account without a rate, and one that opens later', async () => {
    await account('checking', 100_000, '2026-11-13')
    await account('savings', 5_000, '2026-11-13', 'EUR')
    await account('savings', 9_000, '2026-12-01')
    expect((await weeks()).line).toEqual([100_000, 100_000])
  })
})

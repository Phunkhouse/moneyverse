import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Db } from '../db/client.ts'
import { exchangeRate, exchangeRateDay } from '../db/schema.ts'
import { createTestDb, createTestUser } from '../test/database.ts'
import { firstOfDays, GROUP_DAYS, groupsByDay } from './by-day.ts'
import { displayIn } from './display.ts'
import {
  createAccount,
  createCategory,
  createTransaction,
  listTransactions,
  updateAccount,
  type NewAccount,
} from './ledger.ts'
import { loadRateBook } from './rates.ts'
import { countedAccounts } from './reports.ts'
import { monthEndBalances } from '../test/reports.ts'
import { ACCOUNT_GROUP, CALENDAR_MONTH, type Currency } from './types.ts'

// Balances by day themselves are tested with the everyday balance. Invented data only.
let db: Db
let cleanup: () => Promise<void>
let me: string
beforeEach(async () => {
  ;({ db, cleanup } = await createTestDb())
  me = await createTestUser(db)
})
afterEach(() => cleanup())

const TODAY = '2026-11-20'
const FIRST = '2026-10-22'

const account = (
  name: string,
  type: NewAccount['type'],
  openingBalanceMinor: number,
  more: Partial<NewAccount> = {},
) =>
  createAccount(db, me, {
    name,
    type,
    currency: 'CZK',
    openingBalanceMinor,
    openedOn: '2026-01-01',
    ...more,
  })

async function groups({ archived = false, shown = 'CZK' as Currency } = {}) {
  const series = await monthEndBalances(db, me, {
    from: '2026-11',
    to: '2026-11',
    today: TODAY,
    monthStart: CALENDAR_MONTH,
  })
  const book = await loadRateBook(db)
  const display = displayIn(shown, book, TODAY, CALENDAR_MONTH)
  const counted = countedAccounts(series, archived)
  const days = groupsByDay(
    counted,
    await listTransactions(db, me, firstOfDays(TODAY, GROUP_DAYS)),
    { today: TODAY, month: '2026-11' },
    book,
    display,
  )
  /** As Účty shows it: summed in CZK, then converted once. */
  const total = (group: 'everyday' | 'savings') =>
    display.inMonth(
      counted
        .filter((s) => ACCOUNT_GROUP[s.account.type] === group)
        .reduce((sum, s) => sum + (s.months.at(-1)?.czk ?? 0), 0),
      '2026-11',
    )
  return { days, total }
}

describe('groupsByDay', () => {
  it('has the last 30 days of everyday and savings, and nothing for the other groups', async () => {
    const bank = await account('Běžný účet', 'checking', 1_000_000)
    const savings = await account('Spoření', 'savings', 500_000)
    await account('Portfolio', 'brokerage', 900_000)
    await account('Penze', 'retirement', 900_000)
    const food = await createCategory(db, me, {
      kind: 'expense',
      name: 'Jídlo',
    })
    await createTransaction(db, me, crypto.randomUUID(), {
      kind: 'expense',
      date: FIRST,
      accountId: bank.id,
      amountMinor: 1_000,
      categoryId: food.id,
    })
    // Between the groups, unlike inside one, a transfer moves both.
    await createTransaction(db, me, crypto.randomUUID(), {
      kind: 'transfer',
      date: '2026-11-10',
      accountId: bank.id,
      amountMinor: 200_000,
      toAccountId: savings.id,
      toAmountMinor: 200_000,
    })
    const { days } = await groups()
    expect(Object.keys(days)).toEqual(['everyday', 'savings'])
    expect(days.everyday).toHaveLength(GROUP_DAYS)
    expect(days.everyday![0]).toEqual({
      day: FIRST,
      minor: 999_000,
      change: -1_000,
    })
    expect(days.everyday!.at(-1)).toMatchObject({ day: TODAY, minor: 799_000 })
    expect(days.savings!.filter((d) => d.change)).toEqual([
      { day: '2026-11-10', minor: 700_000, change: 200_000 },
    ])
  })

  it('ends at the group’s total, with several currencies', async () => {
    for (const [currency, rateMilli] of [
      ['EUR', 25_333],
      ['USD', 21_777],
    ] as const)
      await db
        .insert(exchangeRate)
        .values({ validFor: TODAY, currency, amount: 1, rateMilli })
    await db.insert(exchangeRateDay).values({ day: TODAY, validFor: TODAY })
    await account('Běžný účet', 'checking', 12_345)
    await account('Cesty', 'checking', 10_001, { currency: 'EUR' })
    await account('Dovolená', 'checking', 333, { currency: 'EUR' })
    await account('Karta', 'credit_card', -7_777, { currency: 'USD' })
    for (const shown of ['CZK', 'EUR'] as const) {
      const { days, total } = await groups({ shown })
      expect(days.everyday!.at(-1)!.minor).toBe(total('everyday'))
    }
  })

  it('counts archived accounts only when net worth does', async () => {
    await account('Spoření', 'savings', 500_000)
    const old = await account('Staré spoření', 'savings', 100_000)
    await updateAccount(db, me, old.id, { archived: true })
    for (const [archived, minor] of [
      [false, 500_000],
      [true, 600_000],
    ] as const) {
      const { days, total } = await groups({ archived })
      expect(days.savings!.at(-1)!.minor).toBe(minor)
      expect(total('savings')).toBe(minor)
    }
  })

  it('has no days for a group without an account open yet', async () => {
    await account('Od prosince', 'savings', 100_000, { openedOn: '2026-12-01' })
    expect((await groups()).days).toEqual({ everyday: [], savings: [] })
  })
})

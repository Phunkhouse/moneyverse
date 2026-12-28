import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Db } from '../db/client.ts'
import { exchangeRate, exchangeRateDay } from '../db/schema.ts'
import { createTestDb, createTestUser } from '../test/database.ts'
import { displayIn } from './display.ts'
import { firstOfDays } from './by-day.ts'
import { everydayBalance, TREND_DAYS } from './everyday.ts'
import {
  createAccount,
  createCategory,
  createTransaction,
  listTransactions,
  updateAccount,
  type NewAccount,
} from './ledger.ts'
import { loadRateBook } from './rates.ts'
import { monthEndBalances } from '../test/reports.ts'
import {
  ACCOUNT_TYPES,
  CALENDAR_MONTH,
  isEveryday,
  ownEveryday,
  type Currency,
} from './types.ts'

// Invented accounts, amounts and rates only (public repository).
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
    openedOn: '2026-09-01',
    ...more,
  })

async function storeRate(
  day: string,
  currency: 'EUR' | 'USD',
  rateMilli: number,
) {
  await db
    .insert(exchangeRate)
    .values({ validFor: day, currency, amount: 1, rateMilli })
  await db
    .insert(exchangeRateDay)
    .values({ day, validFor: day })
    .onConflictDoNothing()
}

async function balance(shown: Currency = 'CZK') {
  const series = await monthEndBalances(db, me, {
    from: '2026-11',
    to: '2026-11',
    today: TODAY,
    monthStart: CALENDAR_MONTH,
  })
  const book = await loadRateBook(db)
  return everydayBalance(
    series,
    await listTransactions(db, me, firstOfDays(TODAY, TREND_DAYS)),
    { today: TODAY, month: '2026-11' },
    book,
    displayIn(shown, book, TODAY, CALENDAR_MONTH),
  )
}
const names = (result: Awaited<ReturnType<typeof balance>>) =>
  result?.items.map((i) => i.account.name)

describe('which accounts count as everyday (ADR 0020)', () => {
  it('counts current accounts and credit cards until the owner chooses', () => {
    expect(
      ACCOUNT_TYPES.filter((type) => isEveryday({ type, everyday: null })),
    ).toEqual(['checking', 'credit_card'])
  })

  it('never counts an investment or a pension, whatever is stored', () => {
    expect(
      ACCOUNT_TYPES.filter((type) => isEveryday({ type, everyday: true })),
    ).toEqual(['checking', 'credit_card', 'savings'])
    expect(
      ACCOUNT_TYPES.filter((type) => isEveryday({ type, everyday: false })),
    ).toEqual([])
  })

  it('stores a choice only when it differs from the type', () => {
    expect(ownEveryday('checking', true)).toBeNull()
    expect(ownEveryday('checking', false)).toBe(false)
    expect(ownEveryday('savings', true)).toBe(true)
    expect(ownEveryday('savings', false)).toBeNull()
  })
})

describe('the everyday balance', () => {
  it('adds chosen savings, subtracts card debt and leaves the rest out', async () => {
    await account('Karta', 'credit_card', -5_180_000)
    await account('Běžný účet', 'checking', 357_000)
    await account('Rezerva', 'savings', 12_106_000, { everyday: true })
    await account('Spoření', 'savings', 90_000_000)
    await account('Fond', 'managed_fund', 80_000_000, { everyday: true })
    await account('Hotovost', 'checking', 70_000, { everyday: false })
    const result = await balance()
    // 3 570 + 121 060 − 51 800, the card last.
    expect(result).toMatchObject({
      total: 7_283_000,
      currency: 'CZK',
      missingRate: false,
    })
    expect(names(result)).toEqual(['Běžný účet', 'Rezerva', 'Karta'])
  })

  it('can be below zero', async () => {
    await account('Běžný účet', 'checking', 100_000)
    await account('Karta', 'credit_card', -300_000)
    expect(await balance()).toMatchObject({ total: -200_000 })
  })

  it('converts several currencies at the rate of today', async () => {
    await storeRate('2026-10-30', 'EUR', 24_000)
    await storeRate(TODAY, 'EUR', 25_000)
    await storeRate(TODAY, 'USD', 20_000)
    await account('Běžný účet', 'checking', 100_000)
    await account('Cesty', 'checking', 10_000, { currency: 'EUR' })
    await account('Karta', 'credit_card', -5_000, { currency: 'USD' })
    // 1 000 Kč + 100 € − 50 $.
    expect(await balance()).toMatchObject({ currency: 'CZK', total: 250_000 })
    expect(await balance('EUR')).toMatchObject({
      currency: 'EUR',
      total: 10_000,
    })
  })

  it('says when an account has no rate, and leaves it out of the sum', async () => {
    await account('Běžný účet', 'checking', 100_000)
    await account('Cesty', 'checking', 10_000, { currency: 'EUR' })
    const result = await balance()
    expect(result).toMatchObject({ total: 100_000, missingRate: true })
    expect(names(result)).toEqual(['Běžný účet', 'Cesty'])
  })

  it('leaves out archived accounts and ones that open later, and is null without any', async () => {
    await account('Spoření', 'savings', 100_000)
    expect(await balance()).toBeNull()
    const old = await account('Starý účet', 'checking', 100_000)
    await updateAccount(db, me, old.id, { archived: true })
    await account('Od prosince', 'checking', 100_000, {
      openedOn: '2026-12-01',
    })
    expect(await balance()).toBeNull()
  })
})

describe('the everyday balance by day (MON-110)', () => {
  type Result = NonNullable<Awaited<ReturnType<typeof balance>>>
  const minors = (days: Result['days']) => days.map((d) => d.minor)
  /** Only the days on which something changed. */
  const changes = (days: Result['days']) =>
    Object.fromEntries(
      days.filter((d) => d.change).map((d) => [d.day, d.change]),
    )

  let food: string
  let pay: string
  beforeEach(async () => {
    food = (await createCategory(db, me, { kind: 'expense', name: 'Jídlo' })).id
    pay = (await createCategory(db, me, { kind: 'income', name: 'Mzda' })).id
  })
  const enter = (
    kind: 'expense' | 'income',
    date: string,
    accountId: string,
    amountMinor: number,
  ) =>
    createTransaction(db, me, crypto.randomUUID(), {
      kind,
      date,
      accountId,
      amountMinor,
      categoryId: kind === 'expense' ? food : pay,
    })

  it('has the end of each of the last 14 days, today last', async () => {
    const bank = await account('Běžný účet', 'checking', 1_000_000)
    // Before the first day, on it, twice on one day, today, and one that has yet to come.
    await enter('expense', '2026-11-06', bank.id, 5_000)
    await enter('expense', '2026-11-07', bank.id, 10_000)
    await enter('expense', '2026-11-15', bank.id, 20_000)
    await enter('income', '2026-11-15', bank.id, 50_000)
    await enter('expense', TODAY, bank.id, 1_000)
    await enter('expense', '2026-11-21', bank.id, 400_000)
    const { total, days, items } = (await balance())!
    expect(days).toHaveLength(TREND_DAYS)
    expect(days[0]).toEqual({
      day: '2026-11-07',
      minor: 985_000,
      change: -10_000,
    })
    expect(days.at(-1)).toEqual({
      day: TODAY,
      minor: 1_014_000,
      change: -1_000,
    })
    expect(total).toBe(1_014_000)
    expect(changes(days)).toEqual({
      '2026-11-07': -10_000,
      '2026-11-15': 30_000,
      [TODAY]: -1_000,
    })
    expect(items[0].days).toEqual(days)
  })

  it('keeps the balance on days without entries', async () => {
    await account('Běžný účet', 'checking', 1_000_000)
    const { days } = (await balance())!
    expect(new Set(minors(days))).toEqual(new Set([1_000_000]))
    expect(days.every((d) => d.change === 0)).toBe(true)
  })

  it('does not move with a transfer between its accounts, and does with one out of it', async () => {
    const bank = await account('Běžný účet', 'checking', 1_000_000)
    const card = await account('Karta', 'credit_card', -300_000)
    const savings = await account('Spoření', 'savings', 0)
    const transfer = (date: string, toAccountId: string) =>
      createTransaction(db, me, crypto.randomUUID(), {
        kind: 'transfer',
        date,
        accountId: bank.id,
        amountMinor: 100_000,
        toAccountId,
        toAmountMinor: 100_000,
      })
    await transfer('2026-11-10', card.id)
    await transfer('2026-11-12', savings.id)
    await enter('expense', '2026-11-14', card.id, 7_000)
    const { days, items } = (await balance())!
    expect(changes(days)).toEqual({
      '2026-11-12': -100_000,
      '2026-11-14': -7_000,
    })
    // The card owes less, then more.
    expect(changes(items[1].days)).toEqual({
      '2026-11-10': 100_000,
      '2026-11-14': -7_000,
    })
  })

  it('has every day at the rate of today, so that only money moves it', async () => {
    await storeRate('2026-11-10', 'EUR', 24_000)
    await storeRate(TODAY, 'EUR', 25_000)
    await account('Běžný účet', 'checking', 100_000)
    const trips = await account('Cesty', 'checking', 10_000, {
      currency: 'EUR',
    })
    await enter('expense', '2026-11-18', trips.id, 1_000)
    const { days, items } = (await balance())!
    expect(changes(days)).toEqual({ '2026-11-18': -25_000 })
    expect(days.at(-1)!.minor).toBe(325_000)
    // An account's own days are in its own currency.
    expect(changes(items[1].days)).toEqual({ '2026-11-18': -1_000 })
    const inEuros = (await balance('EUR'))!
    expect(changes(inEuros.days)).toEqual({ '2026-11-18': -1_000 })
    expect(inEuros.days.at(-1)!.minor).toBe(inEuros.total)
  })

  it('does not move by rounding when euros go from one account to another', async () => {
    await storeRate(TODAY, 'EUR', 25_333)
    const a = await account('Cesty', 'checking', 10_001, { currency: 'EUR' })
    const b = await account('Dovolená', 'checking', 10_001, { currency: 'EUR' })
    await createTransaction(db, me, crypto.randomUUID(), {
      kind: 'transfer',
      date: '2026-11-12',
      accountId: a.id,
      amountMinor: 3_333,
      toAccountId: b.id,
      toAmountMinor: 3_333,
    })
    const { total, days } = (await balance())!
    expect(changes(days)).toEqual({})
    expect(days.at(-1)!.minor).toBe(total)
  })

  it('leaves an account without a rate out of every day', async () => {
    await account('Běžný účet', 'checking', 100_000)
    await account('Cesty', 'checking', 10_000, { currency: 'EUR' })
    expect(new Set(minors((await balance())!.days))).toEqual(new Set([100_000]))
  })

  it('starts on the day the first account opened, and rises when another one opens', async () => {
    const bank = await account('Běžný účet', 'checking', 1_000_000, {
      openedOn: '2026-11-17',
    })
    await account('Hotovost', 'checking', 50_000, { openedOn: '2026-11-19' })
    await enter('expense', '2026-11-18', bank.id, 10_000)
    const { days, items } = (await balance())!
    expect(days).toEqual([
      { day: '2026-11-17', minor: 1_000_000, change: null },
      { day: '2026-11-18', minor: 990_000, change: -10_000 },
      { day: '2026-11-19', minor: 1_040_000, change: 50_000 },
      { day: TODAY, minor: 1_040_000, change: 0 },
    ])
    expect(items[1].days.map((d) => d.day)).toEqual(['2026-11-19', TODAY])
  })

  it('has only today for an account opened today, or later this month', async () => {
    await account('Běžný účet', 'checking', 1_000, { openedOn: TODAY })
    await account('Od konce měsíce', 'checking', 2_000, {
      openedOn: '2026-11-28',
    })
    expect((await balance())!.days).toEqual([
      { day: TODAY, minor: 3_000, change: null },
    ])
  })
})

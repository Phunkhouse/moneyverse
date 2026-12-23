import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Db } from '../db/client.ts'
import { exchangeRate, exchangeRateDay } from '../db/schema.ts'
import { createTestDb, createTestUser } from '../test/database.ts'
import { displayIn } from './display.ts'
import { everydayBalance } from './everyday.ts'
import {
  createAccount,
  createCategory,
  createTransaction,
  updateAccount,
  type NewAccount,
} from './ledger.ts'
import { loadRateBook } from './rates.ts'
import { monthEndBalances } from './reports.ts'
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
const MONTHS = ['2026-09', '2026-10', '2026-11']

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
    from: MONTHS[0],
    to: MONTHS[2],
    today: TODAY,
    monthStart: CALENDAR_MONTH,
  })
  const display = displayIn(
    shown,
    await loadRateBook(db),
    TODAY,
    CALENDAR_MONTH,
  )
  return everydayBalance(series, MONTHS, display)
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

  it('follows the months, today for the running one, from the first account on', async () => {
    const bank = await account('Běžný účet', 'checking', 1_000_000, {
      openedOn: '2026-10-05',
    })
    const food = await createCategory(db, me, {
      kind: 'expense',
      name: 'Jídlo',
    })
    for (const date of ['2026-10-10', '2026-11-10', '2026-11-25'])
      await createTransaction(db, me, crypto.randomUUID(), {
        kind: 'expense',
        date,
        accountId: bank.id,
        amountMinor: 100_000,
        categoryId: food.id,
      })
    expect(await balance()).toMatchObject({
      total: 800_000,
      trend: [900_000, 800_000],
    })
  })

  it('converts several currencies, each month at its own rate', async () => {
    await storeRate('2026-10-30', 'EUR', 24_000)
    await storeRate(TODAY, 'EUR', 25_000)
    await storeRate('2026-10-30', 'USD', 20_000)
    await storeRate(TODAY, 'USD', 20_000)
    await account('Běžný účet', 'checking', 100_000, { openedOn: '2026-10-01' })
    await account('Cesty', 'checking', 10_000, {
      currency: 'EUR',
      openedOn: '2026-10-01',
    })
    await account('Karta', 'credit_card', -5_000, {
      currency: 'USD',
      openedOn: '2026-10-01',
    })
    // 1 000 Kč + 100 € − 50 $: 2 400 Kč, then 2 500 Kč.
    expect(await balance()).toMatchObject({
      currency: 'CZK',
      total: 250_000,
      trend: [240_000, 250_000],
    })
    expect(await balance('EUR')).toMatchObject({
      currency: 'EUR',
      total: 10_000,
      trend: [10_000, 10_000],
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

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Db } from '@/server/db/client.ts'
import { exchangeRate, exchangeRateDay } from '@/server/db/schema.ts'
import { saveBudget } from '@/server/money/budgets.ts'
import {
  createAccount,
  createCategory,
  createTransaction,
  setDisplayCurrency,
  updateAccount,
  updateCategory,
  type NewAccount,
} from '@/server/money/ledger.ts'
import { createRecurring } from '@/server/money/recurring.ts'
import { createTestDb, createTestUser } from '@/server/test/database.ts'
import {
  accountsOverview,
  accountsWithBalances,
  budgetsOverview,
  insightsData,
  picturesOf,
  quickAddData,
  recurringOverview,
  transactionItems,
  transactionsOverview,
} from './money.ts'

// Invented accounts, amounts and rates only (public repository).
let db: Db
let cleanup: () => Promise<void>
let me: string

vi.mock('./db.ts', () => ({ getDb: () => db }))

const TODAY = '2026-11-26'
/** The last day with a rate of its own; later ones use it as an estimate. */
const RATE_DAY = '2026-11-20'

beforeEach(async () => {
  // Only the date: the database needs real timers.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${TODAY}T12:00:00Z`) })
  ;({ db, cleanup } = await createTestDb())
  me = await createTestUser(db)
})
afterEach(async () => {
  vi.useRealTimers()
  await cleanup()
})

const account = (name: string, rest: Partial<NewAccount> = {}) =>
  createAccount(db, me, {
    name,
    type: 'checking',
    currency: 'CZK',
    openingBalanceMinor: 0,
    openedOn: '2026-01-01',
    ...rest,
  })

const category = async (name: string, parentId?: string) =>
  (await createCategory(db, me, { kind: 'expense', name, parentId })).id

const archive = (id: string) => updateCategory(db, me, id, { archived: true })

const spend = (
  accountId: string,
  categoryId: string,
  amountMinor: number,
  date = RATE_DAY,
) =>
  createTransaction(db, me, crypto.randomUUID(), {
    kind: 'expense',
    date,
    accountId,
    categoryId,
    amountMinor,
  })

/** Totals in EUR, at 25 CZK, known for `RATE_DAY` only. */
async function showEuros() {
  await db.insert(exchangeRate).values({
    validFor: RATE_DAY,
    currency: 'EUR',
    amount: 1,
    rateMilli: 25_000,
  })
  await db.insert(exchangeRateDay).values({ day: RATE_DAY, validFor: RATE_DAY })
  await setDisplayCurrency(db, me, 'EUR')
}

describe('accounts', () => {
  it('marks a balance converted at an older rate as estimated', async () => {
    await account('Běžný účet', { openingBalanceMinor: 250_000 })
    await showEuros()
    const expected = { minor: 10_000, currency: 'EUR', estimated: true }
    expect((await accountsWithBalances(me))[0].converted).toEqual(expected)
    expect((await accountsOverview(me)).items[0].converted).toEqual(expected)
  })

  it('shows the opening balance of an account that opens later', async () => {
    await account('Nové spoření', {
      openingBalanceMinor: 500_000,
      openedOn: '2027-02-01',
    })
    expect((await accountsWithBalances(me))[0].balance.minor).toBe(500_000)
    expect((await accountsOverview(me)).items[0].balance.minor).toBe(500_000)
  })

  it('offers each picture once, without the account’s own', () => {
    const item = (id: string, picture: string | null) => ({
      account: { id, name: `Účet ${id}`, picture },
    })
    const items = [
      item('a', 'red'),
      item('b', 'red'),
      item('c', 'blue'),
      item('d', null),
    ]
    const offered = (exceptId?: string) =>
      picturesOf(items, exceptId).map((p) => [p.accountId, p.hash])
    expect(offered()).toEqual([
      ['a', 'red'],
      ['c', 'blue'],
    ])
    expect(offered('c')).toEqual([['a', 'red']])
  })
})

describe('transactions', () => {
  it('marks an entry and the month as estimated only without the day’s own rate', async () => {
    const bank = await account('Běžný účet')
    const food = await category('Jídlo')
    await spend(bank.id, food, 25_000, RATE_DAY)
    await spend(bank.id, food, 50_000, '2026-11-25')
    await showEuros()
    expect((await transactionItems(me)).map((i) => i.converted)).toEqual([
      { minor: 2_000, currency: 'EUR', estimated: true },
      { minor: 1_000, currency: 'EUR', estimated: false },
    ])
    expect((await transactionsOverview(me)).month).toMatchObject({
      currency: 'EUR',
      spent: 3_000,
      entries: 2,
      estimated: true,
    })
  })

  it('does not mark the month when today has a rate', async () => {
    vi.setSystemTime(new Date(`${RATE_DAY}T12:00:00Z`))
    const bank = await account('Běžný účet')
    await spend(bank.id, await category('Jídlo'), 25_000)
    await showEuros()
    expect((await transactionsOverview(me)).month).toMatchObject({
      spent: 1_000,
      estimated: false,
    })
  })

  it('shows nothing of another user', async () => {
    const bank = await account('Běžný účet')
    await spend(bank.id, await category('Jídlo'), 25_000)
    const other = await createTestUser(db)
    expect(await transactionItems(other)).toEqual([])
    expect((await accountsOverview(other)).items).toEqual([])
    expect((await insightsData(other)).categories).toEqual([])
  })
})

describe('quick add', () => {
  it('names an archived subcategory with its archived main category', async () => {
    const travel = await category('Cestování')
    const hotels = await category('Hotely', travel)
    const food = await category('Jídlo')
    const out = await category('Restaurace', food)
    await archive(travel)
    await archive(out)
    const { categories, archived } = await quickAddData(me)
    expect(categories.map((c) => c.id)).toEqual([food])
    const found = (id: string) => archived?.categories.find((c) => c.id === id)
    expect(found(hotels)).toMatchObject({ parentId: null })
    expect(found(hotels)?.name).toContain('Cestování')
    expect(found(hotels)?.name).toContain('Hotely')
    // Its main category is still offered, so it stays under it.
    expect(found(out)).toMatchObject({ name: 'Restaurace', parentId: food })
  })
})

describe('budgets', () => {
  it('lists what no budget covers, and an archived category only with spending', async () => {
    const bank = await account('Běžný účet')
    const food = await category('Jídlo')
    const out = await category('Restaurace', food)
    const fun = await category('Zábava')
    const spent = await category('Archivovaná s útratou')
    const unspent = await category('Archivovaná bez útraty')
    await spend(bank.id, food, 30_000)
    await spend(bank.id, out, 70_000)
    await spend(bank.id, spent, 10_000)
    await archive(spent)
    await archive(unspent)
    await saveBudget(db, me, '2026-11', crypto.randomUUID(), {
      name: 'Restaurace',
      icon: 'cart',
      color: 'sage',
      categoryIds: [out],
      amountMinor: 100_000,
    })
    const { others, budgeted } = await budgetsOverview(me)
    expect(budgeted.map((b) => b.shown)).toEqual([
      { budget: 100_000, spent: 70_000, left: 30_000 },
    ])
    expect(
      others.map(({ id, spent, archived, partly }) => ({
        id,
        spent,
        archived,
        partly,
      })),
    ).toEqual([
      { id: food, spent: 30_000, archived: false, partly: true },
      { id: spent, spent: 10_000, archived: true, partly: false },
      { id: fun, spent: 0, archived: false, partly: false },
    ])
  })
})

describe('recurring payments', () => {
  const repeat = (
    what: string,
    date: string,
    accountId: string,
    categoryId: string,
  ) =>
    createRecurring(db, me, crypto.randomUUID(), {
      everyMonths: 1,
      entry: {
        kind: 'expense',
        date,
        accountId,
        categoryId,
        amountMinor: 49_900,
        what,
      },
    })

  it('sorts payments by the next due day, then by name', async () => {
    const bank = await account('Běžný účet')
    const bills = await category('Služby')
    await repeat('Angličtina', '2026-12-20', bank.id, bills)
    await repeat('Voda', '2026-12-05', bank.id, bills)
    await repeat('Elektřina', '2026-12-05', bank.id, bills)
    const { payments } = await recurringOverview(me)
    expect(payments.map((p) => [p.name, p.nextOn])).toEqual([
      ['Elektřina', '2026-12-05'],
      ['Voda', '2026-12-05'],
      ['Angličtina', '2026-12-20'],
    ])
  })

  it('has an automatic payment in every list once its time has passed', async () => {
    const bank = await account('Běžný účet')
    const { id: accountId } = bank
    await createRecurring(db, me, crypto.randomUUID(), {
      everyMonths: 1,
      automatic: { at: '00:00', from: TODAY },
      entry: {
        kind: 'expense',
        date: TODAY,
        accountId,
        categoryId: await category('Služby'),
        amountMinor: 49_900,
        what: 'Telefon',
      },
    })
    const { payments, occurrences } = await recurringOverview(me)
    const items = await transactionItems(me)
    expect(items.map((i) => [i.what, i.date])).toEqual([['Telefon', TODAY]])
    expect(occurrences[0].state).toBe('confirmed')
    expect(payments[0]).toMatchObject({ automaticAt: '00:00', waiting: false })
  })

  it('cannot be confirmed with an archived category or account', async () => {
    const bank = await account('Běžný účet')
    const old = await account('Starý účet')
    const bills = await category('Služby')
    const gone = await category('Zrušené')
    await repeat('A telefon', '2026-12-05', bank.id, bills)
    await repeat('B časopis', '2026-12-05', bank.id, gone)
    await repeat('C pojištění', '2026-12-05', old.id, bills)
    await archive(gone)
    await updateAccount(db, me, old.id, { archived: true })
    const { payments, occurrences } = await recurringOverview(me)
    expect(payments.map((p) => p.archived)).toEqual([false, true, true])
    expect(
      occurrences.filter((o) => o.name === 'B časopis' && !o.archived),
    ).toEqual([])
  })
})

describe('charts', () => {
  it('lists categories and their parts by the year’s spending, the largest first', async () => {
    const bank = await account('Běžný účet')
    const small = await category('Drobnosti')
    const food = await category('Jídlo')
    const shop = await category('Nákupy', food)
    const out = await category('Restaurace', food)
    await spend(bank.id, small, 10_000)
    await spend(bank.id, shop, 20_000)
    await spend(bank.id, out, 60_000, '2026-10-10')
    const { categories } = await insightsData(me)
    expect(categories.map((c) => c.id)).toEqual([food, small])
    expect(categories[0].parts.map((c) => c.id)).toEqual([out, shop])
    expect(categories[0].spent.slice(-2)).toEqual([60_000, 20_000])
  })
})

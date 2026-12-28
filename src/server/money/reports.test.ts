import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Db } from '../db/client.ts'
import { exchangeRate, exchangeRateDay } from '../db/schema.ts'
import { createTestDb, createTestUser } from '../test/database.ts'
import {
  createAccount,
  createCategory,
  createTransaction,
  listAccounts,
  listCategories,
  listTransactions,
  setMonthValue,
  updateCategory,
  type TransactionInput,
} from './ledger.ts'
import { displayIn } from './display.ts'
import { loadRateBook } from './rates.ts'
import {
  changeThisYear,
  computeMonthlyFlows,
  computeNetWorth,
  computeSpending,
  countedAccounts,
  flowTotals,
  mainCategoryOf,
  netWorthChange,
  sumByMain,
} from './reports.ts'
import {
  monthEndBalances,
  netWorthByMonth,
  spendingByCategory,
} from '../test/reports.ts'
import { CALENDAR_MONTH, type AccountType, type Currency } from './types.ts'

// Invented accounts, amounts and rates only (public repository).
let db: Db
let cleanup: () => Promise<void>
let me: string

beforeEach(async () => {
  ;({ db, cleanup } = await createTestDb())
  me = await createTestUser(db)
})
afterEach(() => cleanup())

const account = (
  type: AccountType,
  opening = 0,
  currency: Currency = 'CZK',
  openedOn = '2026-01-01',
) =>
  createAccount(db, me, {
    name: `Účet ${type} ${currency}`,
    type,
    currency,
    openingBalanceMinor: opening,
    openedOn,
  })

const save = (input: TransactionInput) =>
  createTransaction(db, me, crypto.randomUUID(), input)

async function storeEurRate(
  day: string,
  rateMilli: number,
  coversDays: string[] = [day],
) {
  await db
    .insert(exchangeRate)
    .values({ validFor: day, currency: 'EUR', amount: 1, rateMilli })
  for (const d of coversDays)
    await db.insert(exchangeRateDay).values({ day: d, validFor: day })
}

describe('credit card payment (AC-2)', () => {
  it('moves money between both balances and is not spending', async () => {
    const bank = await account('checking', 5_000_000)
    const card = await account('credit_card')
    const food = await createCategory(db, me, {
      kind: 'expense',
      name: 'Jídlo',
    })
    await save({
      kind: 'expense',
      date: '2026-11-05',
      accountId: card.id,
      amountMinor: 100_000,
      categoryId: food.id,
    })
    await save({
      kind: 'transfer',
      date: '2026-11-20',
      accountId: bank.id,
      amountMinor: 100_000,
      toAccountId: card.id,
    })

    const series = await monthEndBalances(db, me, {
      from: '2026-10',
      to: '2026-11',
      today: '2026-11-27',
      monthStart: CALENDAR_MONTH,
    })
    const byId = new Map(series.map((s) => [s.account.id, s.months]))
    expect(byId.get(bank.id)!.map((m) => m.minor)).toEqual([
      5_000_000, 4_900_000,
    ])
    expect(byId.get(card.id)!.map((m) => m.minor)).toEqual([0, 0])

    const spending = await spendingByCategory(db, me, {
      month: '2026-11',
      monthStart: CALENDAR_MONTH,
    })
    expect(spending.categories).toEqual([
      {
        categoryId: food.id,
        total: 100_000,
        average: null,
        changePercent: null,
      },
    ])
  })
})

describe('net worth (AC-5)', () => {
  it('counts every account type, by group and with debts apart', async () => {
    await account('checking', 1_000_000)
    await account('savings', 2_000_000)
    await account('credit_card', -300_000)
    // An overdraft is a debt too, not less of the group.
    await account('checking', -50_000)
    await account('brokerage', 4_000_000)
    await account('crypto', 500_000)
    await account('managed_fund', 600_000)
    // Money lent out is owned: it adds to investments, never to debts (MON-71).
    await account('private_debt', 250_000)
    await account('retirement', 700_000)
    const [month] = await netWorthByMonth(db, me, {
      from: '2026-11',
      to: '2026-11',
      today: '2026-11-27',
      monthStart: CALENDAR_MONTH,
    })
    expect(month.assets).toEqual({
      everyday: 1_000_000,
      savings: 2_000_000,
      investments: 5_350_000,
      retirement: 700_000,
    })
    expect(month.debtCzk).toBe(-350_000)
    expect(month.totalCzk).toBe(8_700_000)
  })
})

describe('archived accounts in net worth (MON-68)', () => {
  const series = (type: AccountType, czk: number, archived: boolean) => ({
    account: { type, archived },
    months: [{ month: '2026-11', minor: czk, czk, carried: false }],
  })

  it('are left out, or counted with their debts when included', () => {
    const all = [
      series('checking', 50_000, false),
      series('savings', 12_000, true),
      series('credit_card', -2_000, true),
    ] as unknown as Parameters<typeof computeNetWorth>[0]
    const worth = (include: boolean) =>
      computeNetWorth(countedAccounts(all, include), ['2026-11'])[0]
    expect(worth(false)).toMatchObject({
      totalCzk: 50_000,
      assets: { everyday: 50_000, savings: 0 },
      debtCzk: 0,
    })
    expect(worth(true)).toMatchObject({
      totalCzk: 60_000,
      assets: { everyday: 50_000, savings: 12_000 },
      debtCzk: -2_000,
    })
  })
})

describe('net worth change (R-13)', () => {
  const history = (...totals: number[]) =>
    totals.map((total) => ({ total, added: 0, missingRate: false }))

  it('compares with the month that many months ago, or the first one', () => {
    expect(netWorthChange(history(50, 100, 110, 125), 2)).toEqual({
      months: 2,
      tenths: 250,
    })
    expect(netWorthChange(history(100, 90), 12)).toEqual({
      months: 1,
      tenths: -100,
    })
    expect(netWorthChange(history(50, 60, 100))).toEqual({
      months: 2,
      tenths: 1000,
    })
  })

  it('leaves out what accounts opened since then opened with (MON-115)', () => {
    const added =
      (...minor: number[]) =>
      (m: object, i: number) =>
        ({ ...m, added: minor[i] }) as Parameters<typeof netWorthChange>[0][0]
    // 100 at the start, 80 from new accounts since; the start's own opening is in its total.
    const grown = history(100, 150, 190).map(added(100, 50, 30))
    expect(netWorthChange(grown, 2)).toEqual({ months: 2, tenths: 100 })
    expect(netWorthChange(grown, 1)).toEqual({ months: 1, tenths: 67 })
    // A debt that was there before is not a loss.
    expect(netWorthChange(history(100, 70).map(added(0, -30)))?.tenths).toBe(0)
    // More was lost than there was at the start.
    expect(netWorthChange(history(100, 40).map(added(0, 60)))).toBeNull()
  })

  it('stays silent where a percentage would mislead', () => {
    expect(netWorthChange(history(100))).toBeNull()
    expect(netWorthChange(history(0, 100))).toBeNull()
    expect(netWorthChange(history(-100, 100))).toBeNull()
    expect(netWorthChange(history(100, -1))).toBeNull()
    expect(netWorthChange(history(10, 110))).toBeNull()
    const [start, now] = history(100, 110)
    expect(netWorthChange([{ ...start, missingRate: true }, now])).toBeNull()
  })
})

describe('month-end balances (AC-8)', () => {
  it('takes each month’s last day, ignores later entries and starts at the opening month', async () => {
    const bank = await account('checking', 1_000_000, 'CZK', '2026-09-15')
    const salary = await createCategory(db, me, {
      kind: 'income',
      name: 'Mzda',
    })
    const rent = await createCategory(db, me, {
      kind: 'expense',
      name: 'Bydlení',
    })
    await save({
      kind: 'income',
      date: '2026-09-30',
      accountId: bank.id,
      amountMinor: 4_000_000,
      categoryId: salary.id,
    })
    await save({
      kind: 'expense',
      date: '2026-10-01',
      accountId: bank.id,
      amountMinor: 1_500_000,
      categoryId: rent.id,
    })
    await save({
      kind: 'expense',
      date: '2026-11-28',
      accountId: bank.id,
      amountMinor: 1_500_000,
      categoryId: rent.id,
    })
    const [series] = await monthEndBalances(db, me, {
      from: '2026-08',
      to: '2026-12',
      today: '2026-11-27',
      monthStart: CALENDAR_MONTH,
    })
    expect(series.months.map((m) => [m.month, m.minor])).toEqual([
      ['2026-09', 5_000_000],
      ['2026-10', 3_500_000],
      // The current month stops at today; 28 November is still ahead.
      ['2026-11', 3_500_000],
    ])
  })

  it('carries the last monthly value forward and marks it (AC-6 rule)', async () => {
    const fund = await account('managed_fund', 900_000, 'CZK', '2026-08-01')
    await setMonthValue(db, me, {
      accountId: fund.id,
      month: '2026-09',
      valueMinor: 1_000_000,
    })
    const [series] = await monthEndBalances(db, me, {
      from: '2026-08',
      to: '2026-11',
      today: '2026-11-27',
      monthStart: CALENDAR_MONTH,
    })
    expect(series.months.map((m) => [m.month, m.minor, m.carried])).toEqual([
      ['2026-08', 900_000, false],
      ['2026-09', 1_000_000, false],
      ['2026-10', 1_000_000, true],
      ['2026-11', 1_000_000, true],
    ])
  })
})

describe('spending by category (AC-9)', () => {
  it('compares this month with the average of earlier months, without transfers', async () => {
    const bank = await account('checking', 10_000_000)
    const savings = await account('savings')
    const food = await createCategory(db, me, {
      kind: 'expense',
      name: 'Jídlo',
    })
    const fun = await createCategory(db, me, {
      kind: 'expense',
      name: 'Zábava',
    })
    const spend = (date: string, amountMinor: number, categoryId: string) =>
      save({
        kind: 'expense',
        date,
        accountId: bank.id,
        amountMinor,
        categoryId,
      })
    await spend('2026-09-10', 300_000, food.id)
    await spend('2026-10-10', 400_000, food.id)
    await spend('2026-10-12', 100_001, fun.id)
    await spend('2026-11-10', 500_000, food.id)
    await save({
      kind: 'transfer',
      date: '2026-11-11',
      accountId: bank.id,
      amountMinor: 2_000_000,
      toAccountId: savings.id,
    })

    const report = await spendingByCategory(db, me, {
      month: '2026-11',
      monthStart: CALENDAR_MONTH,
    })
    // The history starts in September, so the average covers September and October.
    expect(report.monthsInAverage).toBe(2)
    expect(report.categories).toEqual([
      {
        categoryId: food.id,
        total: 500_000,
        average: 350_000,
        changePercent: 43,
      },
      // 1 000,01 Kč over two months is 500,005 Kč, rounded half away from zero.
      {
        categoryId: fun.id,
        total: 0,
        average: 50_001,
        changePercent: -100,
      },
    ])
    // (3 000 + 4 000 + 1 000,01) / 2
    expect(report.average).toBe(400_001)
  })

  it('has nothing to compare without history, or for a new category', async () => {
    const bank = await account('checking', 10_000_000)
    const [food, fun] = await Promise.all(
      ['Jídlo', 'Zábava'].map((name) =>
        createCategory(db, me, { kind: 'expense', name }),
      ),
    )
    const spend = (date: string, categoryId: string) =>
      save({
        kind: 'expense',
        date,
        accountId: bank.id,
        amountMinor: 10_000,
        categoryId,
      })
    await spend('2026-10-10', food.id)
    await spend('2026-11-10', fun.id)
    const october = await spendingByCategory(db, me, {
      month: '2026-10',
      monthStart: CALENDAR_MONTH,
    })
    expect(october).toMatchObject({ monthsInAverage: 0, average: null })
    expect(october.categories[0].changePercent).toBeNull()
    const november = await spendingByCategory(db, me, {
      month: '2026-11',
      monthStart: CALENDAR_MONTH,
    })
    expect(november.categories[0]).toMatchObject({
      categoryId: fun.id,
      average: 0,
      changePercent: null,
    })
  })
})

describe('foreign currency (AC-15)', () => {
  it('keeps the EUR amount and counts it in CZK at that day’s rate', async () => {
    const eur = await account('checking', 0, 'EUR')
    const food = await createCategory(db, me, {
      kind: 'expense',
      name: 'Jídlo',
    })
    await storeEurRate('2026-11-20', 24_000)
    await storeEurRate('2026-11-23', 25_000)
    const tx = await save({
      kind: 'expense',
      date: '2026-11-20',
      accountId: eur.id,
      amountMinor: 1_000,
      categoryId: food.id,
    })
    expect(tx.amountMinor).toBe(1_000)

    const report = await spendingByCategory(db, me, {
      month: '2026-11',
      monthStart: CALENDAR_MONTH,
    })
    expect(report.categories[0].total).toBe(24_000)
    expect(report.estimated).toBe(false)
  })

  it('uses the last known rate when the day has none, and marks it', async () => {
    const eur = await account('checking', 0, 'EUR')
    const food = await createCategory(db, me, {
      kind: 'expense',
      name: 'Jídlo',
    })
    await storeEurRate('2026-11-20', 24_000)
    await save({
      kind: 'expense',
      date: '2026-11-25',
      accountId: eur.id,
      amountMinor: 1_000,
      categoryId: food.id,
    })
    const report = await spendingByCategory(db, me, {
      month: '2026-11',
      monthStart: CALENDAR_MONTH,
    })
    expect(report.categories[0].total).toBe(24_000)
    expect(report.estimated).toBe(true)
  })

  it('converts month-end balances and records a CZK to EUR transfer in both accounts', async () => {
    const czk = await account('checking', 1_000_000)
    const eur = await account('savings', 0, 'EUR')
    await storeEurRate('2026-10-30', 24_500, ['2026-10-30', '2026-10-31'])
    await save({
      kind: 'transfer',
      date: '2026-10-15',
      accountId: czk.id,
      amountMinor: 250_000,
      toAccountId: eur.id,
      toAmountMinor: 10_150,
    })
    const series = await monthEndBalances(db, me, {
      from: '2026-10',
      to: '2026-10',
      today: '2026-11-27',
      monthStart: CALENDAR_MONTH,
    })
    const eurOctober = series.find((s) => s.account.id === eur.id)!.months[0]
    // 101,50 EUR × 24,5 = 2 486,75 Kč at the month's last rate
    expect(eurOctober).toMatchObject({
      minor: 10_150,
      czk: 248_675,
      estimated: false,
    })
    const czkOctober = series.find((s) => s.account.id === czk.id)!.months[0]
    expect(czkOctober.minor).toBe(750_000)
  })

  it('leaves an account out of totals when no rate exists at all, and says so', async () => {
    await account('checking', 1_000_000)
    await account('savings', 5_000, 'EUR')
    const [month] = await netWorthByMonth(db, me, {
      from: '2026-11',
      to: '2026-11',
      today: '2026-11-27',
      monthStart: CALENDAR_MONTH,
    })
    expect(month).toMatchObject({ totalCzk: 1_000_000, missingRate: true })
  })

  it("shows each month's spending at its own rate (R-23)", async () => {
    await storeEurRate('2026-10-30', 20_000, ['2026-10-31'])
    await storeEurRate('2026-11-30', 25_000)
    const bank = await account('checking', 1_000_000)
    const food = await createCategory(db, me, {
      kind: 'expense',
      name: 'Jídlo',
    })
    for (const date of ['2026-10-10', '2026-11-10'])
      await save({
        kind: 'expense',
        date,
        accountId: bank.id,
        amountMinor: 100_000,
        categoryId: food.id,
      })
    const display = displayIn(
      'EUR',
      await loadRateBook(db),
      '2026-11-30',
      CALENDAR_MONTH,
    )
    const report = computeSpending(
      await listAccounts(db, me),
      await listTransactions(db, me),
      await loadRateBook(db),
      {
        month: '2026-11',
        monthStart: CALENDAR_MONTH,
        show: display.inMonth,
      },
    )
    // The same crowns, but a stronger euro: 40 € against 50 €.
    expect(report).toMatchObject({ monthsInAverage: 1, average: 5_000 })
    expect(report.categories).toEqual([
      { categoryId: food.id, total: 4_000, average: 5_000, changePercent: -20 },
    ])
  })
})

describe('spending under main categories (ADR 0015)', () => {
  it('adds subcategories up in several currencies, and moves the past with them', async () => {
    await storeEurRate('2026-10-15', 24_000)
    await storeEurRate('2026-11-10', 25_000)
    const bank = await account('checking', 10_000_000)
    const euro = await account('checking', 100_000, 'EUR')
    const add = async (name: string, parentId?: string) =>
      (await createCategory(db, me, { kind: 'expense', name, parentId })).id
    const food = await add('Jídlo')
    const out = await add('Restaurace', food)
    const shop = await add('Potraviny', food)
    const trips = await add('Cesty')
    for (const [date, accountId, amountMinor, categoryId] of [
      ['2026-10-15', euro.id, 1_000, out], // 240 Kč
      ['2026-10-16', bank.id, 60_000, shop],
      ['2026-11-10', euro.id, 2_000, out], // 500 Kč
      ['2026-11-11', bank.id, 70_000, shop],
      ['2026-11-12', bank.id, 10_000, food],
      ['2026-11-13', bank.id, 5_000, trips],
    ] as const)
      await save({ kind: 'expense', date, accountId, amountMinor, categoryId })

    const report = async () =>
      spendingByCategory(db, me, {
        month: '2026-11',
        monthStart: CALENDAR_MONTH,
        mainOf: mainCategoryOf(await listCategories(db, me)),
      })
    expect((await report()).categories).toEqual([
      {
        categoryId: food,
        total: 130_000,
        average: 84_000,
        changePercent: 55,
        parts: [
          {
            categoryId: shop,
            total: 70_000,
            average: 60_000,
            changePercent: 17,
          },
          {
            categoryId: out,
            total: 50_000,
            average: 24_000,
            changePercent: 108,
          },
          { categoryId: food, total: 10_000, average: 0, changePercent: null },
        ],
      },
      { categoryId: trips, total: 5_000, average: 0, changePercent: null },
    ])

    const [october] = computeMonthlyFlows(
      await listAccounts(db, me),
      await listTransactions(db, me),
      await loadRateBook(db),
      ['2026-10'],
      CALENDAR_MONTH,
    )
    const byMain = async () =>
      sumByMain(
        october.spentByCategory,
        mainCategoryOf(await listCategories(db, me)),
      )
    expect(await byMain()).toEqual({ [food]: 84_000 })

    // Moved, it takes its past along; the whole stays the same.
    const { average } = await report()
    await updateCategory(db, me, out, { parentId: trips })
    expect(await byMain()).toEqual({ [food]: 60_000, [trips]: 24_000 })
    const moved = await report()
    expect(moved.categories).toMatchObject([
      { categoryId: food, total: 80_000, average: 60_000 },
      { categoryId: trips, total: 55_000, average: 24_000 },
    ])
    expect(moved.average).toBe(average)
  })
})

describe('monthly flows (R-12)', () => {
  it('leaves out an amount with no rate at all and says so', async () => {
    const eur = await account('checking', 0, 'EUR')
    const bank = await account('checking', 100_000)
    const food = await createCategory(db, me, {
      kind: 'expense',
      name: 'Jídlo',
    })
    await save({
      kind: 'expense',
      date: '2026-11-03',
      accountId: eur.id,
      amountMinor: 1_000,
      categoryId: food.id,
    })
    await save({
      kind: 'expense',
      date: '2026-11-04',
      accountId: bank.id,
      amountMinor: 5_000,
      categoryId: food.id,
    })
    const { listAccounts, listTransactions } = await import('./ledger.ts')
    const [november] = computeMonthlyFlows(
      await listAccounts(db, me),
      await listTransactions(db, me),
      await loadRateBook(db),
      ['2026-11'],
      CALENDAR_MONTH,
    )
    // Only the CZK expense is counted; the EUR one is flagged, not guessed.
    expect(november).toMatchObject({
      spentCzk: 5_000,
      missingRate: true,
      estimated: false,
    })
  })

  it('marks a month converted at the last known rate as estimated', async () => {
    const eur = await account('checking', 0, 'EUR')
    const food = await createCategory(db, me, {
      kind: 'expense',
      name: 'Jídlo',
    })
    await storeEurRate('2026-11-02', 25_000)
    await save({
      kind: 'expense',
      date: '2026-11-20',
      accountId: eur.id,
      amountMinor: 1_000,
      categoryId: food.id,
    })
    const { listAccounts, listTransactions } = await import('./ledger.ts')
    const [november] = computeMonthlyFlows(
      await listAccounts(db, me),
      await listTransactions(db, me),
      await loadRateBook(db),
      ['2026-11'],
      CALENDAR_MONTH,
    )
    expect(november).toMatchObject({
      spentCzk: 25_000,
      missingRate: false,
      estimated: true,
    })
  })

  it('sums expenses and income per month in CZK, without transfers', async () => {
    const bank = await account('checking', 1_000_000)
    const eur = await account('checking', 0, 'EUR')
    const savings = await account('savings')
    const food = await createCategory(db, me, {
      kind: 'expense',
      name: 'Jídlo',
    })
    const pay = await createCategory(db, me, { kind: 'income', name: 'Mzda' })
    await storeEurRate('2026-10-10', 25_000)
    await save({
      kind: 'expense',
      date: '2026-10-10',
      accountId: bank.id,
      amountMinor: 10_000,
      categoryId: food.id,
    })
    await save({
      kind: 'expense',
      date: '2026-10-10',
      accountId: eur.id,
      amountMinor: 1_000,
      categoryId: food.id,
    })
    await save({
      kind: 'income',
      date: '2026-11-01',
      accountId: bank.id,
      amountMinor: 500_000,
      categoryId: pay.id,
    })
    await save({
      kind: 'transfer',
      date: '2026-11-02',
      accountId: bank.id,
      amountMinor: 200_000,
      toAccountId: savings.id,
    })
    const { listAccounts, listTransactions } = await import('./ledger.ts')
    const flows = computeMonthlyFlows(
      await listAccounts(db, me),
      await listTransactions(db, me),
      await loadRateBook(db),
      ['2026-10', '2026-11'],
      CALENDAR_MONTH,
    )
    expect(flows.map((f) => [f.month, f.spentCzk, f.incomeCzk])).toEqual([
      // 100 Kč + 10 EUR × 25 Kč
      ['2026-10', 35_000, 0],
      ['2026-11', 0, 500_000],
    ])
    expect(flows.map((f) => f.spentByCategory)).toEqual([
      { [food.id]: 35_000 },
      {},
    ])
  })
})

describe('income and spending over a range (R-13)', () => {
  it('sums the months and gives the saved share of income', () => {
    expect(
      flowTotals([
        { income: 8_000_000, spent: 5_842_000 },
        { income: 0, spent: 0 },
      ]),
    ).toEqual({
      income: 8_000_000,
      spent: 5_842_000,
      saved: 2_158_000,
      savedPercent: 27,
    })
  })

  it('has no share when more was spent, or nothing came in', () => {
    expect(flowTotals([{ income: 100, spent: 150 }])).toMatchObject({
      saved: -50,
      savedPercent: null,
    })
    expect(flowTotals([])).toMatchObject({ saved: 0, savedPercent: null })
  })
})

describe('change this year (R-28)', () => {
  const today = '2026-11-20'
  const changes = async () => {
    const series = await monthEndBalances(db, me, {
      from: '2025-12',
      to: '2026-11',
      today,
      monthStart: CALENDAR_MONTH,
    })
    return series.map(
      (one) => changeThisYear(one, today, CALENDAR_MONTH)?.tenths ?? null,
    )
  }
  const income = async (accountId: string, date: string, amount: number) => {
    const pay = await createCategory(db, me, {
      kind: 'income',
      name: crypto.randomUUID(),
    })
    await save({
      kind: 'income',
      date,
      accountId,
      amountMinor: amount,
      categoryId: pay.id,
    })
  }

  it('compares today with the end of last year, not with the opening', async () => {
    const bank = await account('checking', 50_000, 'CZK', '2025-06-01')
    await income(bank.id, '2025-12-31', 50_000)
    await income(bank.id, '2026-01-01', 3_149)
    expect(await changes()).toEqual([31])
  })

  it('rounds half away from zero, in both directions', async () => {
    const bank = await account('checking', 200_000, 'CZK', '2025-06-01')
    await income(bank.id, '2026-02-01', 100)
    expect(await changes()).toEqual([1])
    const food = await createCategory(db, me, { kind: 'expense', name: 'J' })
    await save({
      kind: 'expense',
      date: '2026-03-01',
      accountId: bank.id,
      amountMinor: 200,
      categoryId: food.id,
    })
    expect(await changes()).toEqual([-1])
  })

  it('takes the opening balance of an account opened this year', async () => {
    const bank = await account('savings', 100_000, 'CZK', '2026-04-10')
    await income(bank.id, '2026-05-01', 25_000)
    expect(await changes()).toEqual([250])
  })

  it('follows a foreign account in its own currency, whatever the rate does', async () => {
    await storeEurRate('2025-12-31', 20_000)
    await storeEurRate('2026-11-20', 30_000)
    const euro = await account('checking', 100_000, 'EUR', '2025-06-01')
    expect(await changes()).toEqual([0])
    await income(euro.id, '2026-05-01', 10_000)
    expect(await changes()).toEqual([100])
  })

  it('compares investment values, carried ones included', async () => {
    const fund = await account('managed_fund', 80_000, 'CZK', '2025-06-01')
    await setMonthValue(db, me, {
      accountId: fund.id,
      month: '2025-10',
      valueMinor: 100_000,
    })
    await setMonthValue(db, me, {
      accountId: fund.id,
      month: '2026-09',
      valueMinor: 94_000,
    })
    expect(await changes()).toEqual([-60])
  })

  it('gives the amount in the account’s currency', async () => {
    const euro = await account('checking', 100_000, 'EUR', '2025-06-01')
    await income(euro.id, '2026-05-01', 29_900)
    const [one] = await monthEndBalances(db, me, {
      from: '2025-12',
      to: '2026-11',
      today,
      monthStart: CALENDAR_MONTH,
    })
    expect(changeThisYear(one, today, CALENDAR_MONTH)).toEqual({
      minor: 29_900,
      tenths: 299,
    })
  })

  it('stays silent where a percentage would mislead', async () => {
    await account('credit_card', -10_000, 'CZK', '2025-06-01')
    await account('checking', 0, 'CZK', '2026-02-01')
    const small = await account('checking', 100, 'CZK', '2025-06-01')
    await income(small.id, '2026-02-01', 1_000)
    await account('checking', 5_000, 'CZK', '2027-01-01')
    expect(await changes()).toEqual([null, null, null, null])
  })
})

describe('a month that starts on a set day (R-31, ADR 0008)', () => {
  const today = '2026-12-10'
  const options = { from: '2026-10', to: '2026-12', today, monthStart: 8 }

  it("groups spending and flows by the user's month", async () => {
    const bank = await account('checking', 1_000_000)
    const food = await createCategory(db, me, {
      kind: 'expense',
      name: 'Jídlo',
    })
    const spend = (date: string, amountMinor: number) =>
      save({
        kind: 'expense',
        date,
        accountId: bank.id,
        amountMinor,
        categoryId: food.id,
      })
    await spend('2026-11-07', 1_000) // October
    await spend('2026-11-08', 2_000) // November, to 7 December
    await spend('2026-12-07', 4_000)
    await spend('2026-12-08', 8_000) // December
    const report = await spendingByCategory(db, me, {
      month: '2026-12',
      monthStart: 8,
    })
    expect(report).toMatchObject({ monthsInAverage: 2, average: 3_500 })
    expect(report.categories[0].total).toBe(8_000)
    const flows = computeMonthlyFlows(
      await listAccounts(db, me),
      await listTransactions(db, me),
      await loadRateBook(db),
      ['2026-10', '2026-11', '2026-12'],
      8,
    )
    expect(flows.map((f) => f.spentCzk)).toEqual([1_000, 6_000, 8_000])
    // The balance is taken on the month's own last day, and today for the current one.
    const [series] = await monthEndBalances(db, me, options)
    expect(series.months.map((m) => m.minor)).toEqual([
      999_000, 993_000, 985_000,
    ])
  })

  it('keeps entered values under their month and converts on its last day', async () => {
    const fund = await account('managed_fund', 500, 'EUR', '2026-11-03')
    await storeEurRate('2026-11-30', 20_000)
    await storeEurRate('2026-12-07', 25_000)
    await setMonthValue(db, me, {
      accountId: fund.id,
      month: '2026-11',
      valueMinor: 1_000,
    })
    const [series] = await monthEndBalances(db, me, options)
    // Opened on 3 November, which is still October here.
    expect(series.months.map((m) => [m.month, m.minor, m.carried])).toEqual([
      ['2026-10', 500, false],
      ['2026-11', 1_000, false],
      ['2026-12', 1_000, true],
    ])
    expect(series.months[1].czk).toBe(25_000)
  })

  it("counts this year from the end of the user's December", async () => {
    const bank = await account('checking', 10_000, 'CZK', '2025-06-01')
    const pay = await createCategory(db, me, { kind: 'income', name: 'Mzda' })
    for (const date of ['2026-01-07', '2026-01-08'])
      await save({
        kind: 'income',
        date,
        accountId: bank.id,
        amountMinor: 10_000,
        categoryId: pay.id,
      })
    // On 5 January 2027 the user's month is still December 2026.
    for (const day of ['2026-12-10', '2027-01-05']) {
      const [one] = await monthEndBalances(db, me, {
        ...options,
        from: '2025-12',
        today: day,
      })
      expect(changeThisYear(one, day, 8)).toEqual({
        minor: 10_000,
        tenths: 500,
      })
    }
  })
})

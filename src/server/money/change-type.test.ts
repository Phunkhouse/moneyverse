import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Db } from '../db/client.ts'
import { createTestDb, createTestUser } from '../test/database.ts'
import { changeAccount } from './change-type.ts'
import {
  createAccount,
  createCategory,
  createTransaction,
  findAccount,
  listMonthValues,
  listTransactions,
  setMonthValue,
  updateTransaction,
} from './ledger.ts'
import { createRecurring, setRecurringEnded } from './recurring.ts'
import { monthEndBalances } from '../test/reports.ts'
import { exportLedger, importLedger, parseExportFile } from './transfer-file.ts'
import { CALENDAR_MONTH, type AccountType } from './types.ts'

// Invented names and amounts only (public repository).
const TODAY = '2026-11-26'
const when = { today: TODAY, monthStart: CALENDAR_MONTH }
const id = () => crypto.randomUUID()
let db: Db
let cleanup: () => Promise<void>
let me: string
let other: string
let food: string

beforeEach(async () => {
  ;({ db, cleanup } = await createTestDb())
  me = await createTestUser(db, 'Já')
  other = await createTestUser(db, 'Někdo jiný')
  food = (await createCategory(db, me, { name: 'Jídlo', kind: 'expense' })).id
})
afterEach(() => cleanup())

const account = async (type: AccountType, openingBalanceMinor: number) =>
  (
    await createAccount(db, me, {
      name: 'Účet',
      type,
      currency: 'CZK',
      openingBalanceMinor,
      openedOn: '2026-08-01',
    })
  ).id
const spend = (accountId: string, date: string, amountMinor: number) =>
  createTransaction(db, me, id(), {
    kind: 'expense',
    date,
    accountId,
    amountMinor,
    categoryId: food,
  })
const change = (accountId: string, type: AccountType, confirmed?: string) =>
  changeAccount(
    db,
    me,
    accountId,
    type,
    { name: 'Účet' },
    { ...when, confirmed },
  )
const months = async (accountId: string, userId = me) =>
  (
    await monthEndBalances(db, userId, {
      from: '2026-08',
      to: '2026-11',
      ...when,
    })
  )
    .find((s) => s.account.id === accountId)!
    .months.map((m) => m.minor)
const typeOf = async (accountId: string) =>
  (await findAccount(db, me, accountId)).type

describe('changing the type within a kind (MON-69)', () => {
  it('changes only the type, and a debt stays a debt', async () => {
    const card = await account('credit_card', -500_000)
    await spend(card, '2026-09-10', 20_000)
    const before = await months(card)
    expect(before.at(-1)).toBe(-520_000)
    for (const type of ['checking', 'savings', 'credit_card'] as const) {
      expect(await change(card, type)).toEqual({ status: 'saved' })
      expect(await typeOf(card)).toBe(type)
      expect(await months(card)).toEqual(before)
    }

    const fund = await account('managed_fund', 100_000)
    await setMonthValue(db, me, {
      accountId: fund,
      month: '2026-10',
      valueMinor: 120_000,
    })
    const values = await months(fund)
    expect(await change(fund, 'private_debt')).toEqual({ status: 'saved' })
    expect(await months(fund)).toEqual(values)
  })
})

describe('from transactions to values', () => {
  it('keeps every month as it was, without asking, and can be changed back', async () => {
    const bank = await account('savings', 100_000)
    await spend(bank, '2026-09-10', 30_000)
    await spend(bank, '2026-11-20', 5_000)
    // Dated ahead: not in today's balance.
    await spend(bank, '2026-11-29', 1_000)
    const before = await months(bank)
    expect(before).toEqual([100_000, 70_000, 70_000, 65_000])

    expect(await change(bank, 'private_debt')).toEqual({ status: 'saved' })
    expect(await months(bank)).toEqual(before)
    expect(await listMonthValues(db, me)).toHaveLength(4)
    expect(await listTransactions(db, me)).toHaveLength(3)

    // The values were only its balances, so they go; later spending then counts as before.
    expect(await change(bank, 'savings')).toEqual({ status: 'saved' })
    expect(await months(bank)).toEqual(before)
    expect(await listMonthValues(db, me)).toEqual([])
    await spend(bank, '2026-11-21', 5_000)
    expect(await change(bank, 'crypto')).toEqual({ status: 'saved' })
    expect((await months(bank)).at(-1)).toBe(60_000)
  })

  it('lets an entry from before the change be edited, on the same account', async () => {
    const bank = await account('savings', 100_000)
    const entry = {
      kind: 'expense',
      date: '2026-09-10',
      accountId: bank,
      amountMinor: 30_000,
      categoryId: food,
    } as const
    const entryId = id()
    await createTransaction(db, me, entryId, entry)
    await change(bank, 'crypto')
    const before = await months(bank)

    await updateTransaction(db, me, entryId, { ...entry, amountMinor: 20_000 })
    expect(await listTransactions(db, me)).toMatchObject([
      { id: entryId, accountId: bank, amountMinor: 20_000 },
    ])
    expect(await months(bank)).toEqual(before)
  })

  it('keeps every value once one was corrected, for changing back', async () => {
    const bank = await account('savings', 100_000)
    await change(bank, 'crypto')
    await setMonthValue(db, me, {
      accountId: bank,
      month: '2026-10',
      valueMinor: 130_000,
    })
    const corrected = await months(bank)
    expect(corrected).toEqual([100_000, 100_000, 130_000, 100_000])

    // Today's balance is the same either way, so there is nothing to ask.
    expect(await change(bank, 'savings')).toEqual({ status: 'saved' })
    expect(await months(bank)).toEqual([100_000, 100_000, 100_000, 100_000])
    expect(await listMonthValues(db, me)).toHaveLength(4)
    expect(await change(bank, 'crypto')).toEqual({ status: 'saved' })
    expect(await months(bank)).toEqual(corrected)
  })

  it('is refused while the account has active recurring payments', async () => {
    const bank = await account('checking', 100_000)
    const rent = id()
    await createRecurring(db, me, rent, {
      everyMonths: 1,
      entry: {
        kind: 'expense',
        date: '2026-12-01',
        accountId: bank,
        amountMinor: 10_000,
        categoryId: food,
        what: 'Nájem',
      },
    })
    expect(await change(bank, 'brokerage')).toEqual({
      status: 'recurring',
      names: ['Nájem'],
    })
    expect(await typeOf(bank)).toBe('checking')
    await setRecurringEnded(db, me, rent, true)
    expect(await change(bank, 'brokerage')).toEqual({ status: 'saved' })
  })
})

describe('from values to transactions', () => {
  it('asks when the balance changes, saves only what was confirmed, and restores the values', async () => {
    const fund = await account('managed_fund', 100_000)
    for (const [month, valueMinor] of [
      ['2026-09', 110_000],
      ['2026-10', 125_000],
    ] as const)
      await setMonthValue(db, me, { accountId: fund, month, valueMinor })
    const before = await months(fund)

    const asked = await change(fund, 'savings')
    expect(asked).toMatchObject({
      status: 'confirm',
      before: 125_000,
      after: 100_000,
    })
    expect(await typeOf(fund)).toBe('managed_fund')
    // Agreeing to another change is not agreeing to this one.
    expect(await change(fund, 'savings', 'savings:1:2')).toEqual(asked)

    const { token } = asked as { token: string }
    expect(await change(fund, 'savings', token)).toEqual({ status: 'saved' })
    expect(await months(fund)).toEqual([100_000, 100_000, 100_000, 100_000])
    expect(await listMonthValues(db, me)).toHaveLength(2)

    // Its export, with the values it no longer uses, can be imported again.
    const file = parseExportFile(JSON.stringify(await exportLedger(db, me)))
    expect(await importLedger(db, other, file)).toMatchObject({
      accounts: 1,
      monthValues: 2,
    })

    const back = await change(fund, 'managed_fund')
    expect(back).toMatchObject({ before: 100_000, after: 125_000 })
    await change(fund, 'managed_fund', (back as { token: string }).token)
    expect(await months(fund)).toEqual(before)
  })
})

it("never changes another user's account, or to an unknown type", async () => {
  const bank = await account('checking', 100_000)
  await expect(
    changeAccount(db, other, bank, 'savings', { name: 'X' }, when),
  ).rejects.toMatchObject({ code: 'NOT_FOUND' })
  await expect(change(bank, 'gold' as AccountType)).rejects.toMatchObject({
    code: 'INVALID',
  })
  expect(await typeOf(bank)).toBe('checking')
})

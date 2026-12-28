import { and, eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Db } from '../db/client.ts'
import {
  accountPicture,
  moneyAccount,
  moneyTransaction,
  monthValue,
  recurring,
} from '../db/schema.ts'
import { createTestDb, createTestUser } from '../test/database.ts'
import { deleteAccount, deletionOf } from './delete-account.ts'
import {
  createAccount,
  createCategory,
  createTransaction,
  deleteTransaction,
  listAccounts,
  listDeletedAccounts,
  listTransactions,
  receiveTransaction,
  setMonthValue,
  updateAccount,
  updateTransaction,
  type Transaction,
} from './ledger.ts'
import { preparePicture, setPicture } from './pictures.ts'
import {
  confirmRecurring,
  createRecurring,
  listRecurring,
  listRecurringMonths,
  updateRecurring,
} from './recurring.ts'
import { monthEndBalances, spendingByCategory } from '../test/reports.ts'
import { exportLedger, importLedger, parseExportFile } from './transfer-file.ts'
import { CALENDAR_MONTH, type Currency } from './types.ts'
import sharp from 'sharp'

// Invented names and amounts only (public repository).
let db: Db
let cleanup: () => Promise<void>
let me: string
let old: string
let bank: string
let food: string

const id = () => crypto.randomUUID()
const account = async (name: string, currency: Currency = 'CZK', user = me) =>
  (
    await createAccount(db, user, {
      name,
      type: 'checking',
      currency,
      openingBalanceMinor: 10_000,
      openedOn: '2026-01-01',
    })
  ).id
const spend = (accountId: string, amountMinor: number, date = '2026-02-10') =>
  createTransaction(db, me, id(), {
    kind: 'expense',
    date,
    accountId,
    amountMinor,
    categoryId: food,
  })
const move = (
  accountId: string,
  toAccountId: string,
  amountMinor: number,
  toAmountMinor?: number,
) =>
  createTransaction(db, me, id(), {
    kind: 'transfer',
    date: '2026-03-05',
    accountId,
    toAccountId,
    amountMinor,
    toAmountMinor,
  })
const archive = (accountId: string) =>
  updateAccount(db, me, accountId, { archived: true })
const remove = async (accountId: string, name: string) => {
  await archive(accountId)
  await deleteAccount(db, me, accountId, name)
}
const RANGE = {
  from: '2026-01',
  to: '2026-04',
  today: '2026-04-20',
  monthStart: CALENDAR_MONTH,
}
const balances = async (accountId: string) =>
  (await monthEndBalances(db, me, RANGE))
    .find((s) => s.account.id === accountId)!
    .months.map((m) => m.minor)
const rowsOfAccounts = () =>
  db.select().from(moneyAccount).where(eq(moneyAccount.userId, me))

beforeEach(async () => {
  ;({ db, cleanup } = await createTestDb())
  me = await createTestUser(db, 'Já')
  old = await account('Staré spoření')
  bank = await account('Běžný účet')
  food = (await createCategory(db, me, { kind: 'expense', name: 'Jídlo' })).id
})
afterEach(() => cleanup())

describe('what may be deleted', () => {
  it('refuses an active account and changes nothing', async () => {
    await spend(old, 500)
    await expect(
      deleteAccount(db, me, old, 'Staré spoření'),
    ).rejects.toMatchObject({ code: 'INVALID' })
    expect(await listTransactions(db, me)).toHaveLength(1)
  })

  it('needs the name, whatever its case', async () => {
    await archive(old)
    for (const wrong of ['', 'Spoření', 'Běžný účet'])
      await expect(deleteAccount(db, me, old, wrong)).rejects.toMatchObject({
        code: 'INVALID',
      })
    await deleteAccount(db, me, old, '  staré SPOŘENÍ ')
    expect((await listAccounts(db, me)).map((a) => a.id)).toEqual([bank])
  })

  it('never reaches another user’s account', async () => {
    const other = await createTestUser(db, 'Někdo jiný')
    await archive(old)
    await expect(
      deleteAccount(db, other, old, 'Staré spoření'),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(deletionOf(db, other, old)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
    expect(await listAccounts(db, me)).toHaveLength(2)
  })
})

describe('deleting', () => {
  it('takes the whole history, and only this account’s', async () => {
    await spend(old, 500)
    await spend(bank, 700)
    await setPicture(
      db,
      me,
      old,
      await preparePicture(
        await sharp({
          create: { width: 9, height: 9, channels: 3, background: 'teal' },
        })
          .png()
          .toBuffer(),
      ),
    )
    const entry = {
      date: '2026-02-01',
      amountMinor: 100,
      what: 'Platba',
    }
    for (const accountId of [old, bank])
      await createRecurring(db, me, id(), {
        everyMonths: 1,
        entry: { ...entry, kind: 'expense', accountId, categoryId: food },
      })
    await createRecurring(db, me, id(), {
      everyMonths: 1,
      entry: { ...entry, kind: 'transfer', accountId: bank, toAccountId: old },
    })
    await archive(old)
    expect(await deletionOf(db, me, old)).toEqual({
      transactions: 1,
      values: 0,
      recurring: 2,
      transfersKept: 0,
    })
    await deleteAccount(db, me, old, 'Staré spoření')

    expect((await listTransactions(db, me)).map((t) => t.accountId)).toEqual([
      bank,
    ])
    expect((await listRecurring(db, me)).map((r) => r.accountId)).toEqual([
      bank,
    ])
    expect(await db.select().from(accountPicture)).toEqual([])
    // Nothing points at it, so not even an emptied row is left.
    expect((await rowsOfAccounts()).map((a) => a.id)).toEqual([bank])
    const { month } = await spendingByCategory(db, me, {
      month: '2026-02',
      monthStart: CALENDAR_MONTH,
    }).then((report) => ({ month: JSON.stringify(report) }))
    expect(month).toContain('700')
    expect(month).not.toContain('1200')
  })

  it('takes monthly values', async () => {
    const fund = (
      await createAccount(db, me, {
        name: 'Fond',
        type: 'managed_fund',
        currency: 'CZK',
        openedOn: '2026-01-01',
      })
    ).id
    await setMonthValue(db, me, {
      accountId: fund,
      month: '2026-02',
      valueMinor: 900,
    })
    await archive(fund)
    expect((await deletionOf(db, me, fund)).values).toBe(1)
    await deleteAccount(db, me, fund, 'Fond')
    expect(await db.select().from(monthValue)).toEqual([])
  })

  it('leaves the other user’s rows alone', async () => {
    const other = await createTestUser(db, 'Někdo jiný')
    const theirs = await account('Staré spoření', 'CZK', other)
    await remove(old, 'Staré spoření')
    expect((await listAccounts(db, other)).map((a) => a.id)).toEqual([theirs])
  })
})

describe('transfers with accounts that stay', () => {
  let out: Transaction
  beforeEach(async () => {
    out = await move(old, bank, 3_000)
    await move(bank, old, 1_000)
    await spend(old, 500)
  })

  it('stay, and the other account keeps every past balance', async () => {
    const before = await balances(bank)
    await archive(old)
    expect(await deletionOf(db, me, old)).toMatchObject({
      transactions: 1,
      transfersKept: 2,
    })
    await deleteAccount(db, me, old, 'Staré spoření')
    expect(await balances(bank)).toEqual(before)
    expect(await listTransactions(db, me)).toHaveLength(2)
    expect((await listAccounts(db, me)).map((a) => a.id)).toEqual([bank])
  })

  it('leave only an emptied row, which goes with the last of them', async () => {
    await remove(old, 'Staré spoření')
    const [left] = await listDeletedAccounts(db, me)
    expect(left).toMatchObject({
      id: old,
      name: '',
      currency: 'CZK',
      openingBalanceMinor: 0,
      deleted: true,
    })
    const [first, second] = await listTransactions(db, me)
    await deleteTransaction(db, me, first.id)
    expect(await listDeletedAccounts(db, me)).toHaveLength(1)
    await deleteTransaction(db, me, second.id)
    expect((await rowsOfAccounts()).map((a) => a.id)).toEqual([bank])
  })

  it('can’t be edited, and the account takes nothing new', async () => {
    await remove(old, 'Staré spoření')
    const missing = { code: 'NOT_FOUND' }
    const again = {
      kind: 'transfer' as const,
      date: '2026-03-06',
      accountId: old,
      toAccountId: bank,
      amountMinor: 5,
    }
    await expect(
      updateTransaction(db, me, out.id, again),
    ).rejects.toMatchObject(missing)
    // Nor by naming only accounts that still exist, from either side of it.
    const third = await account('Třetí účet')
    for (const { id: kept } of await listTransactions(db, me))
      await expect(
        updateTransaction(db, me, kept, { ...again, accountId: third }),
      ).rejects.toMatchObject(missing)
    // One that waited on a device (ADR 0012).
    await expect(
      receiveTransaction(db, me, id(), again, { revised: false }),
    ).rejects.toMatchObject(missing)
    await expect(
      updateAccount(db, me, old, { name: 'Zpátky' }),
    ).rejects.toMatchObject(missing)
    await expect(deleteAccount(db, me, old, '')).rejects.toMatchObject(missing)
  })

  it('go once both accounts are deleted', async () => {
    await remove(old, 'Staré spoření')
    await archive(bank)
    expect(await deletionOf(db, me, bank)).toMatchObject({
      transactions: 2,
      transfersKept: 0,
    })
    await deleteAccount(db, me, bank, 'Běžný účet')
    expect(await rowsOfAccounts()).toEqual([])
    expect(await db.select().from(moneyTransaction)).toEqual([])
  })

  it('survive an export and import, without the name', async () => {
    const euros = await account('Eura', 'EUR')
    await move(euros, bank, 100, 2_500)
    await remove(old, 'Staré spoření')
    await remove(euros, 'Eura')
    const text = JSON.stringify(await exportLedger(db, me))
    expect(text).not.toContain('Staré spoření')
    expect(text).not.toContain('Eura')

    const before = await balances(bank)
    const next = await createTestUser(db, 'Nový')
    const summary = await importLedger(db, next, parseExportFile(text))
    expect(summary).toMatchObject({ accounts: 1, transactions: 3 })
    const [series, ...more] = await monthEndBalances(db, next, RANGE)
    expect(more).toEqual([])
    expect(series.months.map((m) => m.minor)).toEqual(before)
    expect(
      (await listDeletedAccounts(db, next)).map((a) => a.currency).sort(),
    ).toEqual(['CZK', 'EUR'])
  })

  it('are the only thing a file may keep of a deleted account', async () => {
    await remove(old, 'Staré spoření')
    const file = await exportLedger(db, me)
    const used = (change: (f: typeof file) => void) => {
      const copy = structuredClone(file)
      change(copy)
      return () => parseExportFile(JSON.stringify(copy))
    }
    expect(used(() => {})).not.toThrow()
    expect(
      used((f) =>
        f.monthValues.push({ accountId: old, month: '2026-02', valueMinor: 1 }),
      ),
    ).toThrow('monthValues[0].accountId')
    expect(
      used((f) => {
        Object.assign(f.transactions[0], {
          kind: 'expense',
          accountId: old,
          toAccountId: null,
          toAmountMinor: null,
          categoryId: food,
        })
      }),
    ).toThrow('transactions[0].accountId')
  })
})

describe('a recurring payment moved to another account', () => {
  it('doesn’t ask again for the months the deleted account paid', async () => {
    const payment = id()
    const entry = {
      kind: 'expense' as const,
      date: '2026-02-01',
      amountMinor: 100,
      what: 'Nájem',
      categoryId: food,
    }
    await createRecurring(db, me, payment, {
      everyMonths: 1,
      entry: { ...entry, accountId: old },
    })
    await confirmRecurring(db, me, payment, '2026-02', '2026-04-20')
    await updateRecurring(db, me, payment, {
      everyMonths: 1,
      entry: { ...entry, accountId: bank },
    })
    await confirmRecurring(db, me, payment, '2026-03', '2026-04-20')
    await remove(old, 'Staré spoření')

    const months = await listRecurringMonths(db, me)
    expect(
      months.map((m) => [m.month, m.transactionId === null]).sort(),
    ).toEqual([
      ['2026-02', true],
      ['2026-03', false],
    ])
    expect(
      await db
        .select()
        .from(recurring)
        .where(and(eq(recurring.id, payment), eq(recurring.userId, me))),
    ).toHaveLength(1)
  })
})

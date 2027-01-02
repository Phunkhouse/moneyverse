import sharp from 'sharp'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Database } from '../db/client.ts'
import { createTestDb, createTestUser } from '../test/database.ts'
import {
  createAccount,
  createCategory,
  createTransaction,
  deleteTransaction,
  getSettings,
  listAccounts,
  listCategories,
  listTransactions,
  setDisplayCurrency,
  setIncludeArchived,
  setLanguage,
  setNumberFormat,
  setMonthStart,
  setMonthValue,
  setRemindersClosedFor,
  updateAccount,
  updateCategory,
} from './ledger.ts'
import { findPicture, preparePicture, setPicture } from './pictures.ts'
import { listBudgets, writeBudget } from './budgets.ts'
import { listForecasts, saveForecast } from './forecasts.ts'
import {
  confirmAutomatic,
  confirmRecurring,
  createRecurring,
  listRecurring,
  listRecurringMonths,
  setRecurringEnded,
  skipRecurring,
} from './recurring.ts'
import { monthEndBalances } from '../test/reports.ts'
import { IMPORT_MAX_BYTES } from './limits.ts'
import { CALENDAR_MONTH } from './types.ts'
import { lastUsedAccountId, newestFirst } from './usage.ts'
import {
  exportLedger,
  exportText,
  importLedger,
  LedgerNotEmptyError,
  parseExportFile,
  type ExportFile,
} from './transfer-file.ts'

// Invented data only (public repository).
let db: Database
let cleanup: () => Promise<void>
let me: string
let other: string

beforeEach(async () => {
  ;({ db, cleanup } = await createTestDb())
  me = await createTestUser(db, 'Já')
  other = await createTestUser(db, 'Nový uživatel')
})
afterEach(() => cleanup())

/** A small ledger with every kind of row: transfer across currencies, archived rows, values. */
async function seed(userId: string) {
  const bank = await createAccount(db, userId, {
    name: 'Běžný účet',
    type: 'checking',
    currency: 'CZK',
    openingBalanceMinor: 5_000_000,
    openedOn: '2026-01-01',
  })
  const eur = await createAccount(db, userId, {
    name: 'Účet v EUR',
    type: 'savings',
    currency: 'EUR',
    everyday: true,
    openedOn: '2026-01-01',
  })
  const fund = await createAccount(db, userId, {
    name: 'Fond',
    type: 'managed_fund',
    currency: 'CZK',
    icon: 'heart',
    color: 'stone',
    valueReminder: 'half_yearly',
    openingBalanceMinor: 1_000_000,
    openedOn: '2026-01-01',
  })
  await createAccount(db, userId, {
    name: 'Půjčka známému',
    type: 'private_debt',
    currency: 'CZK',
    openingBalanceMinor: 300_000,
    openedOn: '2026-01-01',
  })
  const old = await createAccount(db, userId, {
    name: 'Starý účet',
    type: 'checking',
    currency: 'CZK',
    openedOn: '2026-01-01',
  })
  const food = await createCategory(db, userId, {
    kind: 'expense',
    name: 'Jídlo',
    icon: 'cart',
  })
  const pay = await createCategory(db, userId, { kind: 'income', name: 'Mzda' })
  const gone = await createCategory(db, userId, {
    kind: 'expense',
    name: 'Kouření',
  })
  const id = () => crypto.randomUUID()
  await createTransaction(db, userId, id(), {
    kind: 'income',
    date: '2026-10-01',
    accountId: bank.id,
    amountMinor: 4_000_000,
    categoryId: pay.id,
    what: 'Výplata',
  })
  await createTransaction(db, userId, id(), {
    kind: 'expense',
    date: '2026-10-02',
    accountId: old.id,
    amountMinor: 10_000,
    categoryId: gone.id,
    note: 'Naposledy',
  })
  await createTransaction(db, userId, id(), {
    kind: 'expense',
    date: '2026-10-03',
    accountId: bank.id,
    amountMinor: 12_900,
    categoryId: food.id,
  })
  await createTransaction(db, userId, id(), {
    kind: 'transfer',
    date: '2026-10-04',
    accountId: bank.id,
    amountMinor: 250_000,
    toAccountId: eur.id,
    toAmountMinor: 10_150,
  })
  await setMonthValue(db, userId, {
    accountId: fund.id,
    month: '2026-10',
    valueMinor: 1_050_000,
  })
  const amounts = (...all: number[]) =>
    all.map((amountMinor, i) => ({
      validFrom: ['2026-09', '2026-10'][i],
      amountMinor,
    }))
  await writeBudget(db, userId, {
    id: crypto.randomUUID(),
    name: 'Velké nákupy',
    icon: 'bag',
    color: 'teal',
    categoryIds: [food.id],
    amounts: amounts(600_000, 700_000),
  })
  // Ended, for a category archived since.
  await writeBudget(db, userId, {
    id: crypto.randomUUID(),
    name: 'Kouření',
    icon: 'tag',
    color: 'stone',
    categoryIds: [gone.id],
    amounts: amounts(50_000, 0),
  })
  await updateAccount(db, userId, old.id, { archived: true })
  await updateCategory(db, userId, gone.id, { archived: true })
}

const balances = async (userId: string) =>
  (
    await monthEndBalances(db, userId, {
      from: '2026-10',
      to: '2026-11',
      today: '2026-11-28',
      monthStart: CALENDAR_MONTH,
    })
  )
    .map(({ account, months }) => [
      account.name,
      account.archived,
      months.map((m) => [m.month, m.minor, m.carried]),
    ])
    .sort()

describe('export and re-import (AC-13)', () => {
  it('round-trips the whole ledger into another user with the same balances', async () => {
    await seed(me)
    await setMonthStart(db, me, 8)
    await setDisplayCurrency(db, me, 'USD')
    await setLanguage(db, me, 'en')
    await setNumberFormat(db, me, 'comma')
    await setIncludeArchived(db, me, true)
    const file = await exportLedger(db, me, new Date('2026-11-28T10:00:00Z'))
    expect(file).toMatchObject({ format: 'moneyverse-export', version: 1 })
    expect(JSON.stringify(file)).not.toContain(me)

    const parsed = parseExportFile(JSON.stringify(file))
    const summary = await importLedger(db, other, parsed)
    expect(summary).toEqual({
      accounts: 5,
      categories: 3,
      transactions: 4,
      monthValues: 1,
    })

    expect(await balances(other)).toEqual(await balances(me))
    expect(await getSettings(db, other)).toEqual({
      monthStart: 8,
      displayCurrency: 'USD',
      language: 'en',
      numberFormat: 'comma',
      remindersClosedFor: null,
      includeArchived: true,
    })
    const names = new Map(
      (await listCategories(db, other)).map((c) => [c.id, c.name]),
    )
    const budgets = await listBudgets(db, other)
    expect(
      budgets.map(({ name, icon, color, amounts, categoryIds }) => ({
        name,
        icon,
        color,
        amounts,
        categories: categoryIds.map((id) => names.get(id)),
      })),
    ).toEqual(
      expect.arrayContaining([
        {
          name: 'Velké nákupy',
          icon: 'bag',
          color: 'teal',
          categories: ['Jídlo'],
          amounts: [
            { validFrom: '2026-09', amountMinor: 600_000 },
            { validFrom: '2026-10', amountMinor: 700_000 },
          ],
        },
        {
          name: 'Kouření',
          icon: 'tag',
          color: 'stone',
          categories: ['Kouření'],
          amounts: [
            { validFrom: '2026-09', amountMinor: 50_000 },
            { validFrom: '2026-10', amountMinor: 0 },
          ],
        },
      ]),
    )
    expect(budgets).toHaveLength(2)
    const imported = await listTransactions(db, other)
    const transfer = imported.find((t) => t.kind === 'transfer')!
    expect(transfer).toMatchObject({
      amountMinor: 250_000,
      toAmountMinor: 10_150,
    })
    // Fresh ids: nothing of the original user's rows is reused.
    const originalIds = new Set(
      (await listTransactions(db, me)).map((t) => t.id),
    )
    expect(imported.some((t) => originalIds.has(t.id))).toBe(false)
    expect(
      (await listCategories(db, other))
        .filter((c) => c.archived)
        .map((c) => c.name),
    ).toEqual(['Kouření'])
    expect(
      Object.fromEntries(
        (await listCategories(db, other)).map((c) => [c.name, c.icon]),
      ),
    ).toEqual({ Jídlo: 'cart', Mzda: 'cash', Kouření: 'tag' })
    expect(
      Object.fromEntries(
        (await listAccounts(db, other)).map((a) => [a.name, [a.icon, a.color]]),
      ),
    ).toEqual({
      'Běžný účet': ['wallet', 'ochre'],
      'Účet v EUR': ['piggy', 'sage'],
      Fond: ['heart', 'stone'],
      'Půjčka známému': ['contract', 'clay'],
      'Starý účet': ['wallet', 'ochre'],
    })
    expect(
      (await listAccounts(db, other))
        .filter((a) => a.archived)
        .map((a) => a.name),
    ).toEqual(['Starý účet'])
    expect(
      (await listAccounts(db, other))
        .filter((a) => a.everyday !== null)
        .map((a) => [a.name, a.everyday]),
    ).toEqual([['Účet v EUR', true]])
  })

  it('imports a file from before category icons, with the default ones', async () => {
    await seed(me)
    const old = JSON.parse(JSON.stringify(await exportLedger(db, me)))
    for (const c of old.categories) delete c.icon
    await importLedger(db, other, parseExportFile(JSON.stringify(old)))
    expect(
      Object.fromEntries(
        (await listCategories(db, other)).map((c) => [c.name, c.icon]),
      ),
    ).toEqual({ Jídlo: 'tag', Mzda: 'cash', Kouření: 'tag' })

    old.categories[0].icon = 'dragon'
    expect(() => parseExportFile(JSON.stringify(old))).toThrow('icon')
  })

  it('carries category colours, and which follow another (ADR 0019)', async () => {
    const add = (
      name: string,
      icon: 'cart' | 'cup',
      parentId?: string,
      color?: 'teal' | 'rose',
    ) =>
      createCategory(db, me, { kind: 'expense', name, icon, parentId, color })
    const food = await add('Jídlo', 'cart', undefined, 'teal')
    await add('Oběd', 'cup', food.id)
    await add('Káva', 'cup', food.id, 'rose')
    const file = JSON.parse(JSON.stringify(await exportLedger(db, me)))
    const imported = async (content: unknown) => {
      const user = await createTestUser(db, 'Další')
      await importLedger(db, user, parseExportFile(JSON.stringify(content)))
      return Object.fromEntries(
        (await listCategories(db, user)).map((c) => [
          c.name,
          [c.color, c.ownColor],
        ]),
      )
    }
    expect(await imported(file)).toEqual({
      Jídlo: ['teal', 'teal'],
      Oběd: ['teal', null],
      Káva: ['rose', 'rose'],
    })

    // From before colours: everything looks as it did then.
    for (const c of file.categories) delete c.color
    expect(await imported(file)).toEqual({
      Jídlo: ['sage', null],
      Oběd: ['ochre', 'ochre'],
      Káva: ['ochre', 'ochre'],
    })
    file.categories[0].color = 'red'
    expect(() => parseExportFile(JSON.stringify(file))).toThrow('color')
  })

  it('carries subcategories, each with its own archived state (ADR 0014)', async () => {
    const add = (name: string, parentId?: string) =>
      createCategory(db, me, { kind: 'expense', name, parentId })
    const car = await add('Auto')
    const food = await add('Jídlo')
    const fuel = await add('Ostatní', car.id)
    await add('Ostatní', food.id)
    // Moved under a category created after it, so the file lists it first.
    const late = await add('Doprava')
    await updateCategory(db, me, fuel.id, { parentId: late.id })
    const wash = await add('Mytí', car.id)
    await add('Benzín', car.id)
    await updateCategory(db, me, wash.id, { archived: true })
    await updateCategory(db, me, car.id, { archived: true })
    const file = parseExportFile(JSON.stringify(await exportLedger(db, me)))
    await importLedger(db, other, file)
    const shape = async (userId: string) =>
      (await listCategories(db, userId))
        .map((c) => [c.fullName, c.archived, c.ownArchived])
        .sort()
    expect(await shape(other)).toEqual(await shape(me))
    expect(await shape(other)).toContainEqual(['Auto · Benzín', true, false])
  })

  it('refuses a file whose subcategories break the rules', async () => {
    await seed(me)
    const file = JSON.parse(JSON.stringify(await exportLedger(db, me)))
    const [food, pay, gone] = ['Jídlo', 'Mzda', 'Kouření'].map((name) =>
      file.categories.find((c: { name: string }) => c.name === name),
    )
    const read = (parents: [{ parentId?: unknown }, unknown][]) => {
      for (const [c, parentId] of parents) c.parentId = parentId
      return () => parseExportFile(JSON.stringify(file))
    }
    for (const bad of ['neznámá', pay.id, food.id, 7, null])
      expect(read([[food, bad]]), String(bad)).toThrow('parentId')
    expect(
      read([
        [food, gone.id],
        [gone, food.id],
      ]),
    ).toThrow('parentId')
    expect(
      read([
        [food, gone.id],
        [gone, undefined],
      ]),
    ).not.toThrow()
  })

  it('imports a file from before account icons, colours and value reminders, with the defaults', async () => {
    await seed(me)
    const old = JSON.parse(JSON.stringify(await exportLedger(db, me)))
    for (const a of old.accounts) {
      delete a.icon
      delete a.color
      delete a.valueReminder
      delete a.everyday
    }
    await importLedger(db, other, parseExportFile(JSON.stringify(old)))
    const fund = (await listAccounts(db, other)).find((a) => a.name === 'Fond')
    expect(fund).toMatchObject({
      icon: 'pie',
      color: 'sage',
      valueReminder: 'monthly',
      everyday: null,
    })

    const file = (change: object) =>
      JSON.stringify({ ...old, accounts: [{ ...old.accounts[0], ...change }] })
    expect(() => parseExportFile(file({ icon: 'dragon' }))).toThrow('icon')
    expect(() => parseExportFile(file({ color: 'red' }))).toThrow('color')
    expect(() => parseExportFile(file({ valueReminder: 'daily' }))).toThrow(
      'valueReminder',
    )
    expect(() => parseExportFile(file({ everyday: 'yes' }))).toThrow('everyday')
  })

  it('carries an account’s own picture, checked again like an upload', async () => {
    await seed(me)
    const fund = (await listAccounts(db, me)).find((a) => a.name === 'Fond')!
    const picture = await preparePicture(
      await sharp({
        create: { width: 9, height: 9, channels: 3, background: '#1f3a5f' },
      })
        .png()
        .toBuffer(),
      { website: 'broker.example.test' },
    )
    await setPicture(db, me, fund.id, picture)
    const file = JSON.parse(JSON.stringify(await exportLedger(db, me)))
    await importLedger(db, other, parseExportFile(JSON.stringify(file)))
    const imported = await listAccounts(db, other)
    expect(imported.filter((a) => a.picture).map((a) => a.name)).toEqual([
      'Fond',
    ])
    expect(
      await findPicture(db, other, imported.find((a) => a.picture)!.id),
    ).toMatchObject({ website: 'broker.example.test' })

    // A file made by hand with something else inside: nothing of it is imported.
    const third = await createTestUser(db, 'Třetí')
    file.accounts.find((a: { name: string }) => a.name === 'Fond').picture = {
      image: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>').toString(
        'base64',
      ),
      website: null,
    }
    await expect(
      importLedger(db, third, parseExportFile(JSON.stringify(file))),
    ).rejects.toMatchObject({ code: 'INVALID' })
    expect(await listAccounts(db, third)).toEqual([])
  })

  it('keeps the order of entries within a day, and the last used account (MON-135)', async () => {
    const [a, b] = await Promise.all(
      ['A', 'B'].map((name) =>
        createAccount(db, me, {
          name,
          type: 'checking',
          currency: 'CZK',
          openedOn: '2026-01-01',
        }),
      ),
    )
    const food = await createCategory(db, me, {
      kind: 'expense',
      name: 'Jídlo',
    })
    for (const [what, account] of [
      ['první', a],
      ['druhý', a],
      ['třetí', b],
    ] as const) {
      await createTransaction(db, me, crypto.randomUUID(), {
        kind: 'expense',
        date: '2026-10-03',
        accountId: account.id,
        amountMinor: 1_000,
        categoryId: food.id,
        what,
      })
      // Saved at different times, as people do.
      await new Promise((resolve) => setTimeout(resolve, 2))
    }
    await importLedger(
      db,
      other,
      parseExportFile(exportText(await exportLedger(db, me))),
    )
    const imported = await listTransactions(db, other)
    expect(imported.sort(newestFirst).map((t) => t.what)).toEqual([
      'třetí',
      'druhý',
      'první',
    ])
    const last = lastUsedAccountId(imported)
    expect(
      (await listAccounts(db, other)).find((x) => x.id === last)?.name,
    ).toBe('B')
  })

  it('refuses to import into a ledger that already has data', async () => {
    await seed(me)
    const file = await exportLedger(db, me)
    await expect(importLedger(db, me, file)).rejects.toBeInstanceOf(
      LedgerNotEmptyError,
    )
  })

  it('imports once when two imports start at the same time', async () => {
    await seed(me)
    const file = await exportLedger(db, me)
    const results = await Promise.allSettled([
      importLedger(db, other, file),
      importLedger(db, other, file),
    ])
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    expect(await listAccounts(db, other)).toHaveLength(5)
    expect(await listTransactions(db, other)).toHaveLength(4)
  })

  it('reports a repeated category name as a bad file, not as existing data', async () => {
    await seed(me)
    const file = await exportLedger(db, me)
    file.categories.push({
      ...file.categories[0],
      id: 'copy',
      name: file.categories[0].name.toUpperCase(),
    })
    const error = await importLedger(db, other, file).catch((e: unknown) => e)
    expect(error).not.toBeInstanceOf(LedgerNotEmptyError)
    expect(error).toMatchObject({
      code: 'INVALID',
      message: expect.stringContaining('repeated category'),
    })
    expect(await listAccounts(db, other)).toEqual([])
  })

  it('applies the transfer rules to imported rows', async () => {
    await seed(me)
    const file = await exportLedger(db, me)
    const bankId = file.accounts.find((a) => a.name === 'Běžný účet')!.id
    const oldId = file.accounts.find((a) => a.name === 'Starý účet')!.id
    file.transactions.push({
      id: 'x',
      kind: 'transfer',
      date: '2026-10-05',
      accountId: bankId,
      amountMinor: 1_000,
      categoryId: null,
      toAccountId: oldId,
      toAmountMinor: 999,
      what: null,
      note: null,
    })
    await expect(importLedger(db, other, file)).rejects.toThrow('one amount')
  })

  it('imports ten years of entries in one file, with few statements', async () => {
    const bank = await createAccount(db, me, {
      name: 'Běžný účet',
      type: 'checking',
      currency: 'CZK',
      openedOn: '2016-01-01',
      openingBalanceMinor: 100_000_000,
    })
    const food = await createCategory(db, me, {
      kind: 'expense',
      name: 'Jídlo',
    })
    const file: ExportFile = {
      ...(await exportLedger(db, me)),
      transactions: Array.from({ length: 15_000 }, (_, i) => ({
        id: crypto.randomUUID(),
        kind: 'expense' as const,
        date: `20${16 + Math.floor(i / 1500)}-0${1 + (i % 9)}-1${i % 9}`,
        accountId: bank.id,
        amountMinor: 100 + (i % 5_000),
        categoryId: food.id,
        toAccountId: null,
        toAmountMinor: null,
        what: `Nákup číslo ${i}`,
        note: null,
      })),
    }
    // Vercel refuses a larger request before the app sees it (MON-135).
    const text = exportText(file)
    expect(Buffer.byteLength(text)).toBeLessThan(IMPORT_MAX_BYTES)
    // Each statement is a round trip to Turso, which ends a transaction after five seconds.
    let statements = 0
    const open = db.$client.transaction.bind(db.$client)
    vi.spyOn(db.$client, 'transaction').mockImplementation(async () => {
      const tx = await open('write')
      const execute = tx.execute.bind(tx)
      tx.execute = (statement) => {
        statements++
        return execute(statement)
      }
      return tx
    })
    const started = performance.now()
    const summary = await importLedger(db, other, parseExportFile(text))
    const seconds = (performance.now() - started) / 1000
    console.log(`Imported 15 000 transactions in ${seconds.toFixed(2)} s`)
    expect(summary.transactions).toBe(15_000)
    expect(await listTransactions(db, other)).toHaveLength(15_000)
    console.log(
      `File of ${Buffer.byteLength(text)} bytes, ${statements} statements`,
    )
    expect(statements).toBeGreaterThan(5)
    expect(statements).toBeLessThan(40)
    // A generous bound for slow CI.
    expect(seconds).toBeLessThan(20)
  }, 60_000)

  it('writes nothing when one row is invalid', async () => {
    await seed(me)
    const file = await exportLedger(db, me)
    file.transactions[2].amountMinor = 0
    await expect(importLedger(db, other, file)).rejects.toThrow('positive')
    expect((await listAccounts(db, other)).length).toBe(0)
    expect(await listAccounts(db, other)).toEqual([])
    expect(await listCategories(db, other)).toEqual([])
    expect(await listTransactions(db, other)).toEqual([])
  })

  it('reads only well-formed files of this format and version', async () => {
    await seed(me)
    const good = await exportLedger(db, me)
    const broken = (change: (f: Record<string, unknown>) => void) => {
      const copy = JSON.parse(JSON.stringify(good))
      change(copy)
      return JSON.stringify(copy)
    }
    expect(() => parseExportFile('{')).toThrow('not JSON')
    expect(() => parseExportFile(broken((f) => (f.format = 'other')))).toThrow(
      'format',
    )
    expect(() => parseExportFile(broken((f) => delete f.exportedAt))).toThrow(
      'exportedAt',
    )
    expect(() => parseExportFile(broken((f) => (f.version = 2)))).toThrow(
      'version 2',
    )
    expect(() =>
      parseExportFile(
        broken(
          (f) =>
            ((f.transactions as { accountId: string }[])[0].accountId =
              'nowhere'),
        ),
      ),
    ).toThrow('accountId')
    expect(() =>
      parseExportFile(
        broken(
          (f) => ((f.accounts as { currency: string }[])[0].currency = 'GBP'),
        ),
      ),
    ).toThrow('currency')
    expect(() =>
      parseExportFile(
        broken(
          (f) =>
            ((f.transactions as { amountMinor: number }[])[0].amountMinor =
              1.5),
        ),
      ),
    ).toThrow('amountMinor')
    expect(() =>
      parseExportFile(
        broken(
          (f) => ((f.monthValues as { month: string }[])[0].month = '2026-13'),
        ),
      ),
    ).toThrow('month')
    expect(() => parseExportFile(broken((f) => (f.monthStart = 29)))).toThrow(
      'monthStart',
    )
    expect(() =>
      parseExportFile(broken((f) => (f.displayCurrency = 'GBP'))),
    ).toThrow('displayCurrency')
    expect(() =>
      parseExportFile(broken((f) => (f.includeArchived = 'yes'))),
    ).toThrow('includeArchived')
    expect(() =>
      parseExportFile(broken((f) => (f.numberFormat = 'dot'))),
    ).toThrow('numberFormat')
    expect(() =>
      parseExportFile(broken((f) => (f.remindersClosedFor = '2026-13'))),
    ).toThrow('remindersClosedFor')
    expect(() => parseExportFile(broken((f) => (f.language = 'de')))).toThrow(
      'language',
    )
  })

  it('keeps automatic confirmation, and does not record a deleted month again', async () => {
    await seed(me)
    const [accounts, categories] = await Promise.all([
      listAccounts(db, me),
      listCategories(db, me),
    ])
    const { id } = await createRecurring(db, me, crypto.randomUUID(), {
      everyMonths: 1,
      automatic: { at: '18:30', from: '2026-08-01' },
      entry: {
        kind: 'expense',
        date: '2026-08-31',
        accountId: accounts.find((a) => a.name === 'Běžný účet')!.id,
        categoryId: categories.find((c) => c.kind === 'expense' && !c.archived)!
          .id,
        amountMinor: 29_900,
        what: 'Filmy online',
      },
    })
    await confirmRecurring(db, me, id, '2026-08', '2026-11-26')
    const gone = await confirmRecurring(db, me, id, '2026-09', '2026-11-26')
    await deleteTransaction(db, me, gone.id)

    const file = JSON.parse(JSON.stringify(await exportLedger(db, me)))
    await importLedger(db, other, parseExportFile(JSON.stringify(file)))
    const [copy] = await listRecurring(db, other)
    expect(copy).toMatchObject({
      automaticAt: '18:30',
      automaticFrom: '2026-10-01',
    })
    await confirmAutomatic(db, other, { today: '2026-10-31', time: '18:30' })
    expect(
      (await listRecurringMonths(db, other)).map((m) => m.month).sort(),
    ).toEqual(['2026-08', '2026-10'])

    for (const change of [{ automaticAt: '25:00' }, { automaticFrom: 'x' }])
      expect(() =>
        parseExportFile(
          JSON.stringify({
            ...file,
            recurring: [{ ...file.recurring[0], ...change }],
          }),
        ),
      ).toThrow(Object.keys(change)[0])
  })

  it('keeps recurring payments with their confirmed and skipped months', async () => {
    await seed(me)
    const [accounts, categories] = await Promise.all([
      listAccounts(db, me),
      listCategories(db, me),
    ])
    const account = accounts.find((a) => a.name === 'Běžný účet')!
    const cat = categories.find((c) => c.kind === 'expense' && !c.archived)!
    const make = (name: string, everyMonths = 1) =>
      createRecurring(db, me, crypto.randomUUID(), {
        everyMonths,
        entry: {
          kind: 'expense',
          date: '2026-08-31',
          accountId: account.id,
          categoryId: cat.id,
          amountMinor: 49_900,
          what: name,
        },
      })
    const phone = await make('Telefon')
    const old = await make('Staré předplatné', 24)
    await setRecurringEnded(db, me, old.id, true)
    await confirmRecurring(db, me, phone.id, '2026-08', '2026-11-26')
    await skipRecurring(db, me, phone.id, '2026-09')
    const gone = await confirmRecurring(
      db,
      me,
      phone.id,
      '2026-10',
      '2026-11-26',
    )
    await deleteTransaction(db, me, gone.id)

    const file = JSON.parse(JSON.stringify(await exportLedger(db, me)))
    await importLedger(db, other, parseExportFile(JSON.stringify(file)))
    const copies = await listRecurring(db, other)
    expect(
      copies.map((r) => [r.name, r.startsOn, r.everyMonths, r.ended]).sort(),
    ).toEqual([
      ['Staré předplatné', '2026-08-31', 24, true],
      ['Telefon', '2026-08-31', 1, false],
    ])
    const months = await listRecurringMonths(db, other)
    // October's transaction was deleted, so it is unconfirmed and not in the file.
    expect(months.map((m) => [m.month, m.dueOn]).sort()).toEqual([
      ['2026-08', '2026-08-31'],
      ['2026-09', '2026-09-30'],
    ])
    const confirmed = months.find((m) => m.month === '2026-08')!
    const copied = await listTransactions(db, other)
    expect(copied.find((t) => t.id === confirmed.transactionId)?.what).toBe(
      'Telefon',
    )

    const [first, ...rest] = file.recurring
    const at = file.recurring.findIndex(
      (r: { months: unknown[] }) => r.months.length > 0,
    )
    for (const [change, message] of [
      [{ everyMonths: 0 }, 'everyMonths'],
      [{ everyMonths: 121 }, 'everyMonths'],
      [{ startsOn: '2026-02-30' }, 'startsOn'],
      [{ accountId: 'x' }, 'accountId'],
      [
        {
          months: [
            { month: '2026-08', dueOn: '2026-08-31', transactionId: 'x' },
          ],
        },
        'transactionId',
      ],
      [
        {
          months: [file.recurring[at].months[1], file.recurring[at].months[1]],
        },
        'repeated month',
      ],
    ] as const) {
      expect(() =>
        parseExportFile(
          JSON.stringify({
            ...file,
            recurring: [{ ...first, ...change }, ...rest],
          }),
        ),
      ).toThrow(message)
    }
  })

  it('refuses broken budgets, and takes a file without any', async () => {
    await seed(me)
    const good = JSON.parse(JSON.stringify(await exportLedger(db, me)))
    const income = good.categories.find(
      (c: { kind: string }) => c.kind === 'income',
    )
    const amount = (validFrom: string, amountMinor: number) => ({
      validFrom,
      amountMinor,
    })
    const [first, ...rest] = good.customBudgets
    for (const [change, message] of [
      [{ categoryIds: [income.id] }, 'categoryIds'],
      [{ categoryIds: ['nowhere'] }, 'categoryIds'],
      [
        { categoryIds: [...first.categoryIds, ...rest[0].categoryIds] },
        'category in two budgets',
      ],
      [{ icon: 'nic' }, 'icon'],
      [{ color: 'nic' }, 'color'],
      [{ amounts: [amount('2026-13', 1)] }, 'validFrom'],
      [{ amounts: [amount('2026-10', -1)] }, 'amountMinor'],
      [
        { amounts: [amount('2026-10', 1), amount('2026-10', 2)] },
        'repeated month',
      ],
    ] as const) {
      const customBudgets = [{ ...first, ...change }, ...rest]
      expect(() =>
        parseExportFile(JSON.stringify({ ...good, customBudgets })),
      ).toThrow(message)
    }
    delete good.customBudgets
    delete good.recurring
    await importLedger(db, other, parseExportFile(JSON.stringify(good)))
    expect(await listBudgets(db, other)).toEqual([])
  })

  it('brings forecasts back, refuses broken ones, and takes a file without any', async () => {
    await seed(me)
    const food = (await listCategories(db, me)).find((c) => c.name === 'Jídlo')!
    const save = (today: string, costMinor: number) =>
      saveForecast(db, me, today, crypto.randomUUID(), {
        name: `Obědy ${today}`,
        categoryId: food.id,
        comparedWith: 'Menu',
        startsOn: '2026-01-31',
        months: 3,
        repeats: true,
        costMinor,
      })
    await save('2026-02-01', 100_000)
    await save('2026-10-01', 120_000)
    const good = JSON.parse(exportText(await exportLedger(db, me)))
    expect(good.forecasts).toHaveLength(2)
    const income = good.categories.find(
      (c: { kind: string }) => c.kind === 'income',
    )
    const [first] = good.forecasts
    const cost = first.costs[0]
    for (const [change, message] of [
      [{ categoryId: income.id }, 'categoryId'],
      [{ categoryId: 'nowhere' }, 'categoryId'],
      [{ startsOn: '2026-02-30' }, 'startsOn'],
      [{ repeats: 1 }, 'repeats'],
      [{ repeats: false, stoppedOn: '2026-02-30' }, 'stoppedOn'],
      [{ costs: [{ ...cost, validFrom: '2026-13-01' }] }, 'validFrom'],
      [{ costs: [] }, 'needs a cost'],
      [{ costs: [cost, cost] }, 'repeated day'],
      [{ costs: [{ ...cost, amountMinor: 0 }] }, 'cost must be'],
      [{ months: 25 }, 'months must be'],
      [{ name: '' }, 'name must have'],
    ] as const) {
      const forecasts = [{ ...first, ...change }]
      await expect(
        (async () =>
          importLedger(
            db,
            other,
            parseExportFile(JSON.stringify({ ...good, forecasts })),
          ))(),
      ).rejects.toThrow(message)
    }
    // Refused whole: nothing of the file is left.
    expect(await listCategories(db, other)).toEqual([])

    await importLedger(db, other, parseExportFile(JSON.stringify(good)))
    const again = JSON.parse(exportText(await exportLedger(db, other)))
    const plain = (file: typeof good) =>
      file.forecasts
        .map((f: object) => ({ ...f, categoryId: '' }))
        .sort((a: { name: string }, b: { name: string }) =>
          a.name.localeCompare(b.name),
        )
    expect(plain(again)).toEqual(plain(good))

    const third = await createTestUser(db, 'Starší soubor')
    delete good.forecasts
    await importLedger(db, third, parseExportFile(JSON.stringify(good)))
    expect(await listForecasts(db, third)).toEqual([])
  })

  it('converts the budgets per category of an older file (ADR 0021)', async () => {
    await seed(me)
    const old = JSON.parse(JSON.stringify(await exportLedger(db, me)))
    const food = old.categories.find(
      (c: { name: string }) => c.name === 'Jídlo',
    )
    delete old.customBudgets
    old.categories.push({
      ...food,
      id: 'part',
      name: 'Oběd',
      icon: 'cutlery',
      color: null,
      parentId: food.id,
    })
    const row = (
      categoryId: string,
      validFrom: string,
      amountMinor: number,
    ) => ({
      categoryId,
      validFrom,
      amountMinor,
    })
    old.budgets = [
      row(food.id, '2026-09', 600_000),
      row('part', '2026-10', 150_000),
    ]
    await importLedger(db, other, parseExportFile(JSON.stringify(old)))
    const budgets = await listBudgets(db, other)
    expect(
      Object.fromEntries(
        budgets.map((b) => [b.name, b.amounts.map((a) => a.amountMinor)]),
      ),
    ).toEqual({ Jídlo: [600_000, 450_000], Oběd: [150_000] })

    const broken = [
      [row(food.id, '2026-13', 1)],
      [row(food.id, '2026-10', -1)],
      [row('nowhere', '2026-10', 1)],
      [row(food.id, '2026-10', 1), row(food.id, '2026-10', 1)],
    ]
    for (const budgets of broken)
      expect(() =>
        parseExportFile(JSON.stringify({ ...old, budgets })),
      ).toThrow('budgets[')
  })

  it('leaves the settings alone when an older file has none', async () => {
    await seed(me)
    await setMonthStart(db, other, 15)
    await setDisplayCurrency(db, other, 'EUR')
    await setLanguage(db, other, 'en')
    await setNumberFormat(db, other, 'comma')
    const { monthStart, displayCurrency, includeArchived, ...older } =
      await exportLedger(db, me)
    expect([monthStart, displayCurrency, includeArchived]).toEqual([
      1,
      'CZK',
      false,
    ])
    await setIncludeArchived(db, other, true)
    await setRemindersClosedFor(db, other, '2026-10')
    // Not chosen, so not in the file: the default may change (ADR 0016).
    expect(older).not.toHaveProperty('language')
    expect(older).not.toHaveProperty('numberFormat')
    expect(older).not.toHaveProperty('remindersClosedFor')
    await importLedger(db, other, parseExportFile(JSON.stringify(older)))
    expect(await getSettings(db, other)).toEqual({
      monthStart: 15,
      displayCurrency: 'EUR',
      language: 'en',
      numberFormat: 'comma',
      remindersClosedFor: '2026-10',
      includeArchived: true,
    })
  })
})

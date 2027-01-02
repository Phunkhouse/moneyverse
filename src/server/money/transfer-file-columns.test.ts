// Every ledger column is in the export file or excepted here with a reason (MON-147). A new column
// fails until `fill` gives it a value of its own and the export and import carry it.
import { getTableColumns, getTableName, is } from 'drizzle-orm'
import { SQLiteTable } from 'drizzle-orm/sqlite-core'
import sharp from 'sharp'
import { afterEach, beforeEach, expect, it } from 'vitest'
import type { Db } from '../db/client.ts'
import * as schema from '../db/schema.ts'
import { createTestDb, createTestUser } from '../test/database.ts'
import { emptied } from './delete-account.ts'
import { nameKey } from './ledger.ts'
import { preparePicture } from './pictures.ts'
import {
  exportLedger,
  exportText,
  importLedger,
  parseExportFile,
} from './transfer-file.ts'

/** Tables that are not the user's ledger. */
const NOT_LEDGER: Record<string, string> = {
  user: 'sign-in',
  session: 'sign-in',
  account: 'sign-in',
  verification: 'sign-in',
  passkey: 'sign-in',
  rate_limit: 'sign-in',
  exchange_rate: 'public rates, the same for everyone',
  exchange_rate_day: 'public rates, the same for everyone',
}

/** Columns the file leaves out, in every table or in one. */
const NOT_EXPORTED: Record<string, string> = {
  user_id: 'the importing user’s own',
  created_at: 'the import’s time; the order of entries has a test of its own',
  updated_at: 'the import’s time',
  'account_picture.data': 'made again from the picture in the file',
  'account_picture.hash': 'made again from the picture in the file',
  'custom_budget_category.category_kind': 'always "expense"',
  'forecast.category_kind': 'always "expense"',
}

// Invented data only (public repository).
let db: Db
let cleanup: () => Promise<void>

beforeEach(async () => {
  ;({ db, cleanup } = await createTestDb())
})
afterEach(() => cleanup())

/** Rows that between them give every column a value other than its default. */
async function fill(userId: string) {
  const id = () => crypto.randomUUID()
  const [bank, euro, deleted] = [id(), id(), id()]
  const [food, lunch] = [id(), id()]
  const [bought, sent, sentToDeleted] = [id(), id(), id()]
  const [budget, phone, saving] = [id(), id(), id()]
  await db.insert(schema.moneyAccount).values([
    {
      id: bank,
      userId,
      name: 'Běžný účet',
      type: 'checking',
      currency: 'CZK',
      openingBalanceMinor: 5_000_000,
      openedOn: '2026-01-02',
      icon: 'heart',
      color: 'stone',
      valueReminder: 'half_yearly',
      position: 2,
      overviewPosition: 1,
      everyday: false,
      archived: true,
    },
    {
      id: euro,
      userId,
      name: 'Účet v EUR',
      type: 'savings',
      currency: 'EUR',
      openedOn: '2026-01-03',
    },
    { id: deleted, userId, ...emptied('CZK') },
  ])
  const picture = await preparePicture(
    await sharp({
      create: { width: 8, height: 8, channels: 3, background: '#1f3a5f' },
    })
      .png()
      .toBuffer(),
    { website: 'bank.example.test' },
  )
  await db
    .insert(schema.accountPicture)
    .values({ accountId: bank, userId, ...picture })
  const category = (id: string, name: string) => ({
    id,
    userId,
    kind: 'expense' as const,
    name,
    nameKey: nameKey(name),
  })
  await db.insert(schema.category).values([
    { ...category(food, 'Jídlo'), icon: 'cart', color: 'teal' },
    { ...category(lunch, 'Oběd'), parentId: food, archived: true },
  ])
  await db.insert(schema.moneyTransaction).values([
    {
      id: bought,
      userId,
      kind: 'expense',
      date: '2026-10-02',
      accountId: bank,
      amountMinor: 12_900,
      categoryId: lunch,
      categoryKind: 'expense',
      what: 'Polévka',
      note: 'S kolegy',
    },
    {
      id: sent,
      userId,
      kind: 'transfer',
      date: '2026-10-03',
      accountId: bank,
      amountMinor: 250_000,
      toAccountId: euro,
      toAmountMinor: 10_150,
      what: 'Na dovolenou',
    },
    {
      id: sentToDeleted,
      userId,
      kind: 'transfer',
      date: '2026-10-04',
      accountId: bank,
      amountMinor: 70_000,
      toAccountId: deleted,
      toAmountMinor: 70_000,
      what: 'Na zrušený účet',
    },
  ])
  await db.insert(schema.monthValue).values({
    id: id(),
    userId,
    accountId: euro,
    month: '2026-10',
    valueMinor: 1_050_000,
  })
  await db.insert(schema.customBudget).values({
    id: budget,
    userId,
    name: 'Velké nákupy',
    icon: 'bag',
    color: 'teal',
  })
  await db
    .insert(schema.customBudgetCategory)
    .values({ categoryId: food, budgetId: budget, userId })
  await db.insert(schema.customBudgetAmount).values({
    budgetId: budget,
    userId,
    validFrom: '2026-09',
    amountMinor: 600_000,
  })
  const tickets = id()
  await db.insert(schema.forecast).values({
    id: tickets,
    userId,
    name: 'Obědy v kantýně',
    categoryId: food,
    comparedWith: 'Předplacené menu',
    startsOn: '2026-08-31',
    months: 2,
    repeats: true,
  })
  const stopped = id()
  await db.insert(schema.forecast).values({
    id: stopped,
    userId,
    name: 'Kola místo lístků',
    categoryId: food,
    comparedWith: 'Kupón',
    startsOn: '2026-01-31',
    months: 3,
    stoppedOn: '2026-06-10',
  })
  await db.insert(schema.forecastCost).values({
    forecastId: stopped,
    userId,
    validFrom: '2026-01-31',
    amountMinor: 90_000,
  })
  await db.insert(schema.forecastCost).values([
    {
      forecastId: tickets,
      userId,
      validFrom: '2026-08-31',
      amountMinor: 180_000,
    },
    {
      forecastId: tickets,
      userId,
      validFrom: '2026-10-31',
      amountMinor: 195_000,
    },
  ])
  const payment = { userId, accountId: bank, everyMonths: 3 }
  await db.insert(schema.recurring).values([
    {
      ...payment,
      id: phone,
      name: 'Telefon',
      kind: 'expense',
      amountMinor: 49_900,
      categoryId: food,
      categoryKind: 'expense',
      startsOn: '2026-07-20',
      ended: true,
    },
    {
      ...payment,
      id: saving,
      automaticAt: '18:30',
      automaticFrom: '2026-09-01',
      name: 'Spoření',
      kind: 'transfer',
      amountMinor: 100_000,
      toAccountId: euro,
      toAmountMinor: 4_000,
      startsOn: '2026-10-03',
    },
  ])
  await db.insert(schema.recurringMonth).values([
    { recurringId: phone, userId, month: '2026-07', dueOn: '2026-07-20' },
    {
      recurringId: saving,
      userId,
      month: '2026-10',
      dueOn: '2026-10-03',
      transactionId: sent,
    },
  ])
  await db.insert(schema.userSetting).values({
    userId,
    monthStart: 8,
    displayCurrency: 'USD',
    language: 'en',
    numberFormat: 'comma',
    remindersClosedFor: '2026-10',
    includeArchived: true,
  })
}

const LEDGER = Object.values(schema)
  .filter((table) => is(table, SQLiteTable))
  .filter((table) => !(getTableName(table) in NOT_LEDGER))

type Row = Record<string, unknown>

/** The user's rows by table, without the excepted columns and with names in place of ids. */
async function ledgerOf(userId: string) {
  const tables = new Map<string, Row[]>()
  for (const table of LEDGER) {
    const rows: Row[] = await db.select().from(table)
    tables.set(
      getTableName(table),
      rows.filter((row) => row.userId === userId),
    )
  }
  // An import gives fresh ids, so a reference is compared by what it points at.
  const names = new Map<unknown, string>()
  for (const [table, rows] of tables)
    for (const row of rows)
      if (row.id)
        names.set(row.id, `${table}: ${row.name ?? row.what ?? row.month}`)
  return new Map(
    LEDGER.map((table) => {
      const name = getTableName(table)
      const columns = Object.entries(getTableColumns(table)).filter(
        ([, c]) =>
          !(c.name in NOT_EXPORTED) && !(`${name}.${c.name}` in NOT_EXPORTED),
      )
      return [
        name,
        columns.map(([key, column]) => ({
          column: `${name}.${column.name}`,
          default: column.default,
          values: tables
            .get(name)!
            .map((row) => names.get(row[key]) ?? row[key]),
        })),
      ] as const
    }),
  )
}

it('carries every column of the ledger, or says why not', async () => {
  const me = await createTestUser(db, 'Já')
  const other = await createTestUser(db, 'Nový uživatel')
  await fill(me)
  const text = exportText(await exportLedger(db, me))
  await importLedger(db, other, parseExportFile(text))

  const before = [...(await ledgerOf(me)).values()].flat()
  const after = [...(await ledgerOf(other)).values()].flat()
  // First of all `fill` must use the column, or losing it would not show.
  expect(
    before
      .filter((c) => c.values.every((v) => v === null || v === c.default))
      .map((c) => c.column),
    'columns without a value of their own in fill()',
  ).toEqual([])
  const sorted = (values: unknown[]) =>
    values.map((v) => JSON.stringify(v)).sort()
  expect(
    before
      .filter(
        (c, i) =>
          JSON.stringify(sorted(c.values)) !==
          JSON.stringify(sorted(after[i].values)),
      )
      .map((c) => c.column),
    'columns the export or the import loses',
  ).toEqual([])
})

it('has no exception for a column or table that is gone', () => {
  const tables = Object.values(schema).filter((t) => is(t, SQLiteTable))
  const known = new Set(
    tables.flatMap((table) => [
      getTableName(table),
      ...Object.values(getTableColumns(table)).flatMap((c) => [
        c.name,
        `${getTableName(table)}.${c.name}`,
      ]),
    ]),
  )
  expect(
    [...Object.keys(NOT_LEDGER), ...Object.keys(NOT_EXPORTED)].filter(
      (name) => !known.has(name),
    ),
  ).toEqual([])
})

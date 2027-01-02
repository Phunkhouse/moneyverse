import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { sql } from 'drizzle-orm'
import { migrate } from 'drizzle-orm/libsql/migrator'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { convertCategoryBudgets, listBudgets } from '../money/budgets.ts'
import { listCategories } from '../money/ledger.ts'
import { ICON_COLORS, ICONS } from '../money/types.ts'
import { createDb, type Database } from './client.ts'

// Invented data only (public repository).
/** A database with every migration before the given one, and rows written as they were then. */
async function databaseBefore(index: number, statements: string[]) {
  const dir = await mkdtemp(path.join(tmpdir(), 'moneyverse-migration-'))
  const before = path.join(dir, 'drizzle')
  await cp('drizzle', before, { recursive: true })
  const journal = path.join(before, 'meta/_journal.json')
  const { entries, ...rest } = JSON.parse(await readFile(journal, 'utf8'))
  await writeFile(
    journal,
    JSON.stringify({
      ...rest,
      entries: entries.filter((e: { idx: number }) => e.idx < index),
    }),
  )
  const db = createDb(`file:${path.join(dir, 'test.db')}`)
  await migrate(db, { migrationsFolder: before })
  for (const statement of statements) await db.run(sql.raw(statement))
  return { db, dir }
}

/** Runs one migration's statements where foreign keys stay on: there the file's PRAGMA does nothing. */
async function runWithForeignKeys(db: Database, file: string) {
  const text = await readFile(`drizzle/${file}.sql`, 'utf8')
  await db.transaction(async (tx) => {
    for (const statement of text.split('--> statement-breakpoint'))
      await tx.run(sql.raw(statement))
  })
}

describe('0019_custom_repeat rebuilds the recurring payments', () => {
  let dir: string
  let db: Database

  /** Everything before 0019, with a payment that has a confirmed and a skipped month. */
  beforeEach(async () => {
    ;({ db, dir } = await databaseBefore(19, [
      `insert into user (id, name, email) values ('u', 'Já', 'ja@example.test')`,
      `insert into money_account (id, user_id, name, type, currency, opened_on) values ('a', 'u', 'Účet', 'checking', 'CZK', '2026-01-01')`,
      `insert into category (id, user_id, kind, name, name_key) values ('c', 'u', 'expense', 'Služby', 'služby')`,
      `insert into recurring (id, user_id, name, kind, account_id, amount_minor, category_id, category_kind, every_months, starts_on) values ('r', 'u', 'Telefon', 'expense', 'a', 49900, 'c', 'expense', 3, '2026-01-31')`,
      `insert into recurring_month (recurring_id, user_id, month, due_on, transaction_id) values ('r', 'u', '2026-01', '2026-01-31', 't')`,
      `insert into recurring_month (recurring_id, user_id, month, due_on) values ('r', 'u', '2026-04', '2026-04-30')`,
    ]))
  })
  afterEach(() => rm(dir, { recursive: true, force: true }))

  const all = async () => ({
    payments: await db.all(sql`select * from recurring`),
    months: await db.all(sql`select * from recurring_month order by month`),
  })
  const expectSame = async (before: Awaited<ReturnType<typeof all>>) => {
    expect(before.months).toHaveLength(2)
    // Later migrations may add columns.
    expect(await all()).toMatchObject(before)
    expect(await db.all(sql`pragma foreign_key_check`)).toEqual([])
    expect(
      await db.all(
        sql`select name from sqlite_master where substr(name, 1, 2) = '__' and name <> '__drizzle_migrations'`,
      ),
    ).toEqual([])
    await db.run(sql`update recurring set every_months = 24`)
    await expect(
      db.run(sql`update recurring set every_months = 121`),
    ).rejects.toThrow()
    // The months still belong to their payment.
    await db.run(sql`delete from recurring`)
    expect((await all()).months).toEqual([])
  }

  it('keeps every payment and its months', async () => {
    const before = await all()
    await migrate(db, { migrationsFolder: 'drizzle' })
    await expectSame(before)
  })

  it('keeps them also where foreign keys stay on', async () => {
    const before = await all()
    await runWithForeignKeys(db, '0019_custom_repeat')
    await expectSame(before)
  })
})

describe('0020_custom_budgets converts the budgets per category', () => {
  // The bus came after the migration, which therefore does not know its colour.
  const iconsThen = ICONS.filter((icon) => icon !== 'bus')
  let dir: string
  let db: Database

  const category = (
    id: string,
    { parent = '', icon = 'cart', color = '', archived = 0, user = 'u' } = {},
  ) =>
    `insert into category (id, user_id, kind, name, name_key, icon, color, parent_id, archived) values ('${id}', '${user}', 'expense', 'Název ${id}', '${id}', '${icon}', nullif('${color}', ''), nullif('${parent}', ''), ${archived})`
  const budget = (id: string, from: string, amount: number, user = 'u') =>
    `insert into budget (user_id, category_id, valid_from, amount_minor) values ('${user}', '${id}', '${from}', ${amount})`

  beforeEach(async () => {
    ;({ db, dir } = await databaseBefore(20, [
      `insert into user (id, name, email) values ('u', 'Já', 'ja@example.test')`,
      `insert into user (id, name, email) values ('v', 'Někdo', 'nekdo@example.test')`,
      // A main category lowered by two parts, one of them later, raised and then ended.
      category('food', { color: 'rose' }),
      category('out', { parent: 'food', icon: 'cutlery' }),
      category('shop', { parent: 'food', color: 'sky' }),
      category('old-part', { parent: 'food', archived: 1 }),
      budget('food', '2026-06', 1000),
      budget('out', '2026-07', 300),
      budget('shop', '2026-08', 400),
      budget('shop', '2026-09', 500),
      budget('shop', '2026-11', 0),
      budget('old-part', '2026-06', 50),
      budget('food', '2026-10', 700),
      // Its part has more than it does, and had less before.
      category('home', { icon: 'home' }),
      category('energy', { parent: 'home', icon: 'bolt' }),
      budget('home', '2026-06', 200),
      budget('energy', '2026-06', 150),
      budget('energy', '2026-09', 250),
      // Never more than its part, so nothing of it is left.
      category('fun', { icon: 'ticket' }),
      category('cinema', { parent: 'fun' }),
      budget('fun', '2026-06', 100),
      budget('cinema', '2026-06', 100),
      // A part whose main one has none, one that ended, one that never was, an archived pair.
      category('kids'),
      category('clubs', { parent: 'kids' }),
      budget('clubs', '2026-06', 120),
      category('smoking', { archived: 1 }),
      budget('smoking', '2026-06', 90),
      budget('smoking', '2026-08', 0),
      category('nothing'),
      budget('nothing', '2026-06', 0),
      category('theirs', { user: 'v' }),
      budget('theirs', '2026-06', 80, 'v'),
      // Every icon's own colour.
      ...iconsThen.flatMap((icon) => [
        category(`icon-${icon}`, { icon }),
        budget(`icon-${icon}`, '2026-06', 1),
      ]),
    ]))
  })
  afterEach(() => rm(dir, { recursive: true, force: true }))

  const converted = async (userId: string) =>
    new Map((await listBudgets(db, userId)).map((b) => [b.id, b]))

  async function expectConverted() {
    const mine = await converted('u')
    const months = (id: string) =>
      Object.fromEntries(
        (mine.get(id)?.amounts ?? []).map((a) => [a.validFrom, a.amountMinor]),
      )
    expect(mine.get('food')).toMatchObject({
      name: 'Název food',
      icon: 'cart',
      color: 'rose',
      categoryIds: ['food'],
    })
    expect(months('food')).toEqual({
      '2026-06': 1000,
      '2026-07': 700,
      '2026-08': 300,
      '2026-09': 200,
      '2026-10': 0,
      '2026-11': 400,
    })
    expect(months('out')).toEqual({ '2026-07': 300 })
    // Without a colour of its own it had its main category's.
    expect(mine.get('out')?.color).toBe('rose')
    expect(mine.get('shop')?.color).toBe('sky')
    expect(months('home')).toEqual({ '2026-06': 50, '2026-09': 0 })
    expect(months('energy')).toEqual({ '2026-06': 150, '2026-09': 250 })
    expect(months('clubs')).toEqual({ '2026-06': 120 })
    expect(months('smoking')).toEqual({ '2026-06': 90, '2026-08': 0 })
    for (const id of ['fun', 'nothing', 'old-part', 'kids', 'theirs'])
      expect(mine.has(id)).toBe(false)
    for (const icon of iconsThen)
      expect(mine.get(`icon-${icon}`)?.color).toBe(ICON_COLORS[icon])
    expect([...(await converted('v')).keys()]).toEqual(['theirs'])
    expect(await db.all(sql`pragma foreign_key_check`)).toEqual([])
  }

  it('lowers a main one by its parts, month by month', async () => {
    await migrate(db, { migrationsFolder: 'drizzle' })
    await expectConverted()
    // 0022 drops the old table, and nothing else with it.
    expect(
      await db.all(
        sql`select name from sqlite_master where tbl_name = 'budget'`,
      ),
    ).toEqual([])
  })

  it('does the same where foreign keys stay on', async () => {
    await runWithForeignKeys(db, '0020_custom_budgets')
    await expectConverted()
    await runWithForeignKeys(db, '0022_drop_budget')
    await expectConverted()
  })

  it('agrees with what an older export file is converted by', async () => {
    const rows = await db.all<{
      categoryId: string
      validFrom: string
      amountMinor: number
    }>(
      sql`select category_id as categoryId, valid_from as validFrom, amount_minor as amountMinor from budget where user_id = 'u'`,
    )
    await migrate(db, { migrationsFolder: 'drizzle' })
    const categories = (await listCategories(db, 'u')).map((c) => ({
      ...c,
      color: c.ownColor,
      archived: c.ownArchived,
    }))
    const byName = (a: { name: string }, b: { name: string }) =>
      a.name < b.name ? -1 : 1
    expect(convertCategoryBudgets(rows, categories).sort(byName)).toEqual(
      [...(await converted('u')).values()]
        .map(({ name, icon, color, categoryIds, amounts }) => ({
          name,
          icon,
          color,
          categoryIds,
          amounts,
        }))
        .sort(byName),
    )
  })

  it('refuses a category in two budgets, an income one and another user’s', async () => {
    await migrate(db, { migrationsFolder: 'drizzle' })
    await db.run(
      sql.raw(
        `insert into category (id, user_id, kind, name, name_key) values ('pay', 'u', 'income', 'Mzda', 'mzda')`,
      ),
    )
    for (const [categoryId, kind] of [
      ['out', 'expense'],
      ['pay', 'expense'],
      ['pay', 'income'],
      ['theirs', 'expense'],
    ])
      await expect(
        db.run(
          sql`insert into custom_budget_category (category_id, budget_id, user_id, category_kind) values (${categoryId}, 'food', 'u', ${kind})`,
        ),
      ).rejects.toThrow()
  })
})

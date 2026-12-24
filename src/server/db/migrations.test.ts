import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { sql } from 'drizzle-orm'
import { migrate } from 'drizzle-orm/libsql/migrator'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createDb, type Db } from './client.ts'

// Invented data only (public repository).
describe('0019_custom_repeat rebuilds the recurring payments', () => {
  let dir: string
  let db: Db

  /** Everything before 0019, with a payment that has a confirmed and a skipped month. */
  beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), 'moneyverse-migration-'))
    const before = path.join(dir, 'drizzle')
    await cp('drizzle', before, { recursive: true })
    const journal = path.join(before, 'meta/_journal.json')
    const { entries, ...rest } = JSON.parse(await readFile(journal, 'utf8'))
    await writeFile(
      journal,
      JSON.stringify({
        ...rest,
        entries: entries.filter((e: { idx: number }) => e.idx < 19),
      }),
    )
    db = createDb(`file:${path.join(dir, 'test.db')}`)
    await migrate(db, { migrationsFolder: before })
    for (const statement of [
      `insert into user (id, name, email) values ('u', 'Já', 'ja@example.test')`,
      `insert into money_account (id, user_id, name, type, currency, opened_on) values ('a', 'u', 'Účet', 'checking', 'CZK', '2026-01-01')`,
      `insert into category (id, user_id, kind, name, name_key) values ('c', 'u', 'expense', 'Služby', 'služby')`,
      `insert into recurring (id, user_id, name, kind, account_id, amount_minor, category_id, category_kind, every_months, starts_on) values ('r', 'u', 'Telefon', 'expense', 'a', 49900, 'c', 'expense', 3, '2026-01-31')`,
      `insert into recurring_month (recurring_id, user_id, month, due_on, transaction_id) values ('r', 'u', '2026-01', '2026-01-31', 't')`,
      `insert into recurring_month (recurring_id, user_id, month, due_on) values ('r', 'u', '2026-04', '2026-04-30')`,
    ])
      await db.run(sql.raw(statement))
  })
  afterEach(() => rm(dir, { recursive: true, force: true }))

  const all = async () => ({
    payments: await db.all(sql`select * from recurring`),
    months: await db.all(sql`select * from recurring_month order by month`),
  })
  const expectSame = async (before: Awaited<ReturnType<typeof all>>) => {
    expect(before.months).toHaveLength(2)
    expect(await all()).toEqual(before)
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
    const file = await readFile('drizzle/0019_custom_repeat.sql', 'utf8')
    await db.transaction(async (tx) => {
      // Inside a transaction the file's own PRAGMA does nothing.
      for (const statement of file.split('--> statement-breakpoint'))
        await tx.run(sql.raw(statement))
    })
    await expectSame(before)
  })
})

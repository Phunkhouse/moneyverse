// The development seed shows every state (AGENTS.md, "Seed data"): a new enum value, a rejected row
// or a scenario missing from the inventory fails here.
import { readFile } from 'node:fs/promises'
import { sql } from 'drizzle-orm'
import { getTableConfig, SQLiteTable } from 'drizzle-orm/sqlite-core'
import { describe, expect, it } from 'vitest'
import * as schema from '../src/server/db/schema.ts'
import { ICON_GROUPS } from '../src/server/money/types.ts'
import {
  addMonths,
  monthOf,
  todayInPrague,
} from '../src/server/money/calendar.ts'
import {
  budgetsFor,
  computeBudgets,
  listBudgets,
} from '../src/server/money/budgets.ts'
import {
  listAccounts,
  listCategories,
  listMonthValues,
  listTransactions,
} from '../src/server/money/ledger.ts'
import {
  listRecurring,
  listRecurringMonths,
  occurrencesOf,
} from '../src/server/money/recurring.ts'
import { loadRateBook } from '../src/server/money/rates.ts'
import {
  computeMonthlyFlows,
  mainCategoryOf,
  netWorthByMonth,
} from '../src/server/money/reports.ts'
import { CALENDAR_MONTH } from '../src/server/money/types.ts'
import { createTestDb } from '../src/server/test/database.ts'
import { seedDevelopment } from './development.ts'
import { uid } from './helpers.ts'
import { PERSONAS } from './personas.ts'

async function seeded(now: Date, options: { rates?: boolean } = {}) {
  const { db, cleanup } = await createTestDb()
  await seedDevelopment(db, { now, ...options })
  return { db, cleanup }
}

// Ordinary, first and last days of a month, a leap day and the turn of a year.
const DAYS = ['2026-12-21', '2027-01-01', '2027-03-31', '2028-02-29']

// Each test writes the whole seed; a busy machine needs more than the default five seconds.
describe('development seed', { timeout: 30_000 }, () => {
  it.each(DAYS)('has every enum value and scenario on %s', async (day) => {
    const now = new Date(`${day}T10:00:00Z`)
    const { db, cleanup } = await seeded(now)
    try {
      const missing: string[] = []
      const icons = new Set<string>()
      for (const table of Object.values(schema)) {
        if (!(table instanceof SQLiteTable)) continue
        const { name, columns } = getTableConfig(table)
        for (const column of columns) {
          if (!column.enumValues?.length) continue
          const rows = await db.all<{ value: string }>(
            sql`select distinct ${sql.identifier(column.name)} as value from ${sql.identifier(name)}`,
          )
          const present = new Set(rows.map((r) => r.value))
          // One icon of each group is enough: /dev/kit shows them all.
          if (column.name === 'icon') {
            for (const icon of present) icons.add(icon)
            continue
          }
          // Accounts and categories share one set of colours, and the accounts have them all.
          if (name === 'category' && column.name === 'color') continue
          for (const value of column.enumValues)
            if (!present.has(value))
              missing.push(`${name}.${column.name}=${value}`)
        }
      }
      for (const [group, names] of Object.entries(ICON_GROUPS))
        if (!names.some((icon) => icons.has(icon)))
          missing.push(`an icon of the group ${group}`)
      expect(missing).toEqual([])

      // Every record seeds/README.md marks `present` exists.
      const readme = await readFile('seeds/README.md', 'utf8')
      const keys = [...readme.matchAll(/^\|.*\| present \|$/gm)].flatMap(
        ([row]) =>
          [...row.matchAll(/`([a-z-]*(?:acc|cat|tx|rec)-[a-z-]+)`/g)].map(
            ([, key]) => key,
          ),
      )
      expect(keys.length).toBeGreaterThan(20)
      const ids = new Set(
        (
          await db.all<{ id: string }>(
            sql`select id from money_account union all select id from category union all select id from money_transaction union all select id from recurring`,
          )
        ).map((r) => r.id),
      )
      expect(keys.filter((key) => !ids.has(uid(key)))).toEqual([])
      for (const { id } of PERSONAS) expect(readme).toContain(`\`${id}\``)
    } finally {
      await cleanup()
    }
  })

  it('shows the states that depend on dates, rates and values', async () => {
    const now = new Date('2026-12-21T10:00:00Z')
    const today = todayInPrague(now)
    const current = monthOf(today, CALENDAR_MONTH)
    const { db, cleanup } = await seeded(now)
    try {
      const range = {
        from: addMonths(current, -11),
        to: current,
        today,
        monthStart: CALENDAR_MONTH,
      }
      const full = await netWorthByMonth(db, 'usr-full', range)
      expect(full).toHaveLength(12)
      expect(full.every((m) => m.totalCzk > 0 && !m.missingRate)).toBe(true)
      const skipped = full.find((m) => m.month === addMonths(current, -7))
      expect(skipped?.carried).toBe(true)
      expect(full.at(-1)?.estimated).toBe(true)
      expect(full.at(-2)?.estimated).toBe(false)

      const debt = await netWorthByMonth(db, 'usr-in-debt', range)
      expect(debt.at(-1)!.totalCzk).toBeLessThan(0)

      const values = await listMonthValues(db, 'usr-full')
      const entered = (month: string) =>
        values.filter((v) => v.month === month).length
      expect(entered(addMonths(current, -1))).toBe(3)
      expect(entered(current)).toBe(1)
    } finally {
      await cleanup()
    }
  })

  it('has budgets with room, too fast, over and over in total', async () => {
    const now = new Date('2026-12-21T10:00:00Z')
    const today = todayInPrague(now)
    const { db, cleanup } = await seeded(now)
    const report = async (userId: string, monthStart: number) => {
      const [flow] = computeMonthlyFlows(
        await listAccounts(db, userId),
        await listTransactions(db, userId),
        await loadRateBook(db),
        [monthOf(today, monthStart)],
        monthStart,
      )
      const budgets = budgetsFor(await listBudgets(db, userId), flow.month)
      const mainOf = mainCategoryOf(await listCategories(db, userId))
      return computeBudgets(budgets, flow, today, monthStart, mainOf)
    }
    try {
      const full = await report('usr-full', CALENDAR_MONTH)
      expect(new Set(full.categories.map((c) => c.state))).toEqual(
        new Set(['ok', 'fast', 'over']),
      )
      // A limit inside a main category's own, and one that stands alone.
      const within = new Map(
        full.categories.map((c) => [c.categoryId, c.within]),
      )
      expect(within.get(uid('cat-groceries'))).toBe(uid('cat-food'))
      expect(within.get(uid('cat-kids-clubs'))).toBe(null)
      expect(full.total?.state).not.toBe('over')
      expect(full.otherCzk).toBeGreaterThan(0)
      expect((await report('usr-in-debt', 9)).total?.state).toBe('over')
    } finally {
      await cleanup()
    }
  })

  it.each(DAYS)('has recurring payments in every state on %s', async (day) => {
    const { db, cleanup } = await seeded(new Date(`${day}T10:00:00Z`))
    try {
      const [payments, decisions, transactions] = await Promise.all([
        listRecurring(db, 'usr-full'),
        listRecurringMonths(db, 'usr-full'),
        listTransactions(db, 'usr-full'),
      ])
      const found = occurrencesOf(
        payments,
        decisions,
        new Set(transactions.map((t) => t.id)),
        { today: day, to: addMonths(day.slice(0, 7), 12) },
      )
      expect(new Set(found.map((o) => o.state))).toEqual(
        new Set(['confirmed', 'skipped', 'due', 'planned']),
      )
      expect(new Set(payments.map((p) => p.everyMonths))).toEqual(
        new Set([1, 2, 3, 12, 24]),
      )
      const waiting = found.filter((o) => o.state === 'due')
      expect(waiting.length).toBeLessThan(6)
      expect(waiting.map((o) => o.recurringId)).toEqual(
        expect.arrayContaining([uid('rec-phone'), uid('rec-hosting')]),
      )
    } finally {
      await cleanup()
    }
  })

  it('can leave the rates out, for the missing-rate notes', async () => {
    const { db, cleanup } = await seeded(new Date('2026-12-21T10:00:00Z'), {
      rates: false,
    })
    try {
      expect((await loadRateBook(db)).lookup('EUR', '2026-12-01')).toBeNull()
    } finally {
      await cleanup()
    }
  })
})

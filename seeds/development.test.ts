// The development seed shows every state (AGENTS.md, "Seed data"): a new enum value, a rejected row
// or a scenario missing from the inventory fails here.
import { LIST_STEP } from '../src/server/money/entries.ts'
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
  activeBudgets,
  computeBudgets,
  coverOf,
  listBudgets,
} from '../src/server/money/budgets.ts'
import {
  listAccounts,
  listCategories,
  listMonthValues,
  listTransactions,
} from '../src/server/money/ledger.ts'
import {
  computeForecast,
  listForecasts,
  roundsOf,
} from '../src/server/money/forecasts.ts'
import {
  listRecurring,
  listRecurringMonths,
  occurrencesOf,
} from '../src/server/money/recurring.ts'
import { loadRateBook } from '../src/server/money/rates.ts'
import { computeMonthlyFlows } from '../src/server/money/reports.ts'
import { netWorthByMonth } from '../src/server/test/reports.ts'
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
          // Everything shares one set of colours, and the accounts have them all.
          if (name !== 'money_account' && column.name === 'color') continue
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
          [
            ...row.matchAll(/`([a-z-]*(?:acc|cat|tx|rec|bud|fc)-[a-z-]+)`/g),
          ].map(([, key]) => key),
      )
      expect(keys.length).toBeGreaterThan(20)
      const ids = new Set(
        (
          await db.all<{ id: string }>(
            sql`select id from money_account union all select id from category union all select id from money_transaction union all select id from recurring union all select id from custom_budget union all select id from forecast`,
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
      const categories = await listCategories(db, userId)
      const stored = await listBudgets(db, userId)
      const budgets = activeBudgets(stored, categories, flow.month)
      const cover = coverOf(budgets, categories)
      return {
        ...computeBudgets(budgets, cover, flow, today, monthStart),
        stored,
        cover,
      }
    }
    try {
      const full = await report('usr-full', CALENDAR_MONTH)
      expect(new Set(full.budgets.map((b) => b.state))).toEqual(
        new Set(['ok', 'fast', 'over']),
      )
      // A subcategory in another budget than its main category, and one without a budget there.
      expect(full.cover(uid('cat-groceries'))).toBe(uid('bud-food'))
      expect(full.cover(uid('cat-restaurants'))).toBe(uid('bud-going-out'))
      expect(full.cover(uid('cat-kids-clubs'))).toBe(uid('bud-clubs'))
      expect(full.cover(uid('cat-kids'))).toBeUndefined()
      // Counted without a category; not counted once ended, or only for an archived one.
      const counted = full.budgets.map((b) => b.id)
      expect(counted).toContain(uid('bud-reserve'))
      expect(full.stored.map((b) => b.id)).toEqual(
        expect.arrayContaining([uid('bud-household'), uid('bud-daycare')]),
      )
      expect(counted).not.toContain(uid('bud-household'))
      expect(counted).not.toContain(uid('bud-daycare'))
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
        { today: day, time: '11:00', to: addMonths(day.slice(0, 7), 12) },
      )
      expect(new Set(found.map((o) => o.state))).toEqual(
        new Set(['confirmed', 'skipped', 'due', 'planned']),
      )
      expect(new Set(payments.map((p) => p.everyMonths))).toEqual(
        new Set([1, 2, 3, 12, 24]),
      )
      expect(new Set(found.map((o) => o.automaticAt))).toEqual(
        new Set([null, '12:00', '18:00']),
      )
      const waiting = found.filter(
        (o) => o.state === 'due' && o.automaticAt === null,
      )
      expect(waiting.length).toBeLessThan(6)
      expect(waiting.map((o) => o.recurringId)).toEqual(
        expect.arrayContaining([uid('rec-phone'), uid('rec-hosting')]),
      )
    } finally {
      await cleanup()
    }
  })

  it.each(DAYS)('has a forecast in every state on %s', async (day) => {
    const { db, cleanup } = await seeded(new Date(`${day}T10:00:00Z`))
    try {
      const [stored, categories, accounts, transactions, book] =
        await Promise.all([
          listForecasts(db, 'usr-full'),
          listCategories(db, 'usr-full'),
          listAccounts(db, 'usr-full'),
          listTransactions(db, 'usr-full'),
          loadRateBook(db),
        ])
      const reports = (key: string) => {
        const forecast = stored.find((f) => f.id === uid(key))!
        return roundsOf(forecast, day).map((round) =>
          computeForecast(forecast, round, day, {
            categories,
            accounts,
            transactions,
            book,
          }),
        )
      }
      for (const [key, state] of [
        ['fc-too-early', 'too_early'],
        ['fc-on-track', 'on_track'],
        ['fc-too-close', 'too_close'],
        ['fc-not-working-out', 'not_working_out'],
        ['fc-paid-off', 'paid_off'],
        ['fc-not-paid-off', 'not_paid_off'],
      ])
        expect(reports(key).map((r) => r.state)).toEqual([state])
      expect(reports('fc-paid-off')[0].finished).toBe(true)
      expect(reports('fc-not-paid-off')[0].finished).toBe(false)
      // The first round keeps the cost it was measured by.
      const [first, second, ...more] = reports('fc-second-round')
      expect(more).toEqual([])
      expect(first).toMatchObject({ finished: true, state: 'paid_off' })
      expect(second.costCzk).not.toBe(first.costCzk)
      expect(reports('fc-stopped').map((r) => r.finished)).toEqual([true, true])
      expect(reports('fc-monthly').length).toBeGreaterThan(6)
    } finally {
      await cleanup()
    }
  })

  it('has lists longer than what is shown at first, and shorter ones', async () => {
    const { db, cleanup } = await seeded(new Date('2026-12-21T10:00:00Z'))
    try {
      const count = async (userId: string) =>
        (await listTransactions(db, userId)).length
      expect(await count('usr-full')).toBeGreaterThan(2 * LIST_STEP)
      expect(await count('usr-edge')).toBeLessThan(LIST_STEP)
      // An account's page has its own list (MON-144).
      const used = Map.groupBy(
        await listTransactions(db, 'usr-full'),
        (tx) => tx.accountId,
      )
      const most = Math.max(...[...used.values()].map((all) => all.length))
      expect(most).toBeGreaterThan(LIST_STEP)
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

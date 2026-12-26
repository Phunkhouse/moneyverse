// A failed query must not put its values in the server log: they hold amounts, notes and session
// tokens. Drizzle's error is patched for that (patches/), and Next.js, Better Auth and our own code
// all print that error.
import { inspect } from 'node:util'
import { sql } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { signedSessionValue } from '../auth/dev-sign-in.ts'
import {
  createTestAuth,
  createTestUser,
  TEST_BASE_URL,
} from '../test/database.ts'
import type { Db } from './client.ts'
import { moneyTransaction } from './schema.ts'

type TestAuth = Awaited<ReturnType<typeof createTestAuth>>
let t: TestAuth

beforeEach(async () => {
  t = await createTestAuth()
})
afterEach(async () => {
  vi.restoreAllMocks()
  await t.cleanup()
})

describe('a failed query', () => {
  const entry = {
    id: 'invented-entry',
    kind: 'expense' as const,
    date: '2026-12-01',
    accountId: 'no-such-account',
    amountMinor: 987_654,
    categoryId: 'no-such-category',
    categoryKind: 'expense' as const,
    what: 'Invented visit',
    note: 'Invented note',
  }
  const fail = async (db: Pick<Db, 'insert'>, userId: string) =>
    db.insert(moneyTransaction).values({ ...entry, userId })

  it('says what failed and why, without the values', async () => {
    const userId = await createTestUser(t.db)
    const failures = [
      () => fail(t.db, userId),
      () => t.db.transaction((tx) => fail(tx, userId)),
    ]
    for (const failure of failures) {
      const error = await failure().then(
        () => null,
        (reason: unknown) => reason,
      )
      // What console.error() prints for an error, its own properties and causes included.
      const printed = inspect(error, { depth: null })
      expect(printed).toContain('insert into "money_transaction"')
      expect(printed).toContain('FOREIGN KEY constraint failed')
      for (const value of [...Object.values(entry), userId]) {
        // The kind is also a word of its own in names, so it says nothing.
        if (value !== 'expense') expect(printed).not.toContain(String(value))
      }
    }
  })

  it('keeps a session token out of what Better Auth logs', async () => {
    const userId = await createTestUser(t.db)
    const { secret } = await t.auth.$context
    const cookie = await signedSessionValue(t.auth, secret, userId)
    const token = decodeURIComponent(cookie).split('.')[0]
    const headers = new Headers({
      cookie: `better-auth.session_token=${cookie}`,
    })
    expect(await t.auth.api.getSession({ headers })).not.toBeNull()

    await t.db.run(sql`drop table "session"`)
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    await expect(t.auth.api.getSession({ headers })).rejects.toThrow()
    const response = await t.auth.handler(
      new Request(`${TEST_BASE_URL}/api/auth/get-session`, { headers }),
    )
    expect(response.status).toBe(500)

    const printed = inspect(log.mock.calls, { depth: null })
    expect(printed).toContain('no such table: session')
    expect(printed).not.toContain(token)
  })
})

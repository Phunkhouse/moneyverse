import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Db } from '@/server/db/client.ts'
import { createAccount } from '@/server/money/ledger.ts'
import { confirmAutomatic } from '@/server/money/recurring.ts'
import { createTestDb, createTestUser } from '@/server/test/database.ts'
import { GET } from './route.ts'

// Invented data only (public repository).
let db: Db
let cleanup: () => Promise<void>
let me: string

vi.mock('next/server', () => ({ connection: async () => {} }))
vi.mock('../../_lib/db.ts', () => ({ getDb: () => db }))
vi.mock('../../_lib/auth.ts', () => ({
  getAuth: () => ({
    api: { getSession: async () => ({ user: { id: me } }) },
  }),
}))
vi.mock('@/server/money/recurring.ts', async (original) => ({
  ...(await original<typeof import('@/server/money/recurring.ts')>()),
  confirmAutomatic: vi.fn(),
}))

beforeEach(async () => {
  ;({ db, cleanup } = await createTestDb())
  me = await createTestUser(db)
})
afterEach(async () => {
  vi.restoreAllMocks()
  await cleanup()
})

it('exports what there is when automatic payments cannot be recorded', async () => {
  await createAccount(db, me, {
    name: 'Běžný účet',
    type: 'checking',
    currency: 'CZK',
    openingBalanceMinor: 0,
    openedOn: '2026-01-01',
  })
  vi.mocked(confirmAutomatic).mockRejectedValue(new Error('database is locked'))
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})

  const response = await GET(new Request('http://localhost/api/export'))
  expect(response.status).toBe(200)
  expect(await response.text()).toContain('Běžný účet')
  expect(log).toHaveBeenCalledOnce()
})

// The development seed: every state and feature on invented data (inventory: seeds/README.md).
// Runs on a freshly migrated local database only; scripts/db-reset.ts checks the target.
import { sql } from 'drizzle-orm'
import type { Db } from '../src/server/db/client.ts'
import { user } from '../src/server/db/schema.ts'
import { todayInPrague } from '../src/server/money/calendar.ts'
import { fullLedger, historyStart } from './full-ledger.ts'
import { writeLedger } from './helpers.ts'
import { PERSONAS } from './personas.ts'
import { writeRates } from './rates.ts'
import {
  edgeLedger,
  firstDaysLedger,
  inDebtLedger,
  noEntriesLedger,
} from './small-ledgers.ts'

export async function seedDevelopment(
  db: Db,
  /** `rates: false` shows the "no ČNB rate at all" state, which is the same for every persona. */
  { now = new Date(), rates = true }: { now?: Date; rates?: boolean } = {},
) {
  const today = todayInPrague(now)
  // Hundreds of small writes into a file that is thrown away if anything fails: don't wait for the
  // disk after each one.
  await db.run(sql`pragma synchronous = off`)
  await db.insert(user).values(
    PERSONAS.map(({ id, name, email }) => ({
      id,
      name,
      email,
      emailVerified: true,
    })),
  )
  if (rates) await writeRates(db, historyStart(today), today)
  await writeLedger(db, 'usr-full', fullLedger(today))
  await writeLedger(db, 'usr-no-entries', noEntriesLedger(today))
  await writeLedger(db, 'usr-first-days', firstDaysLedger(today))
  await writeLedger(db, 'usr-in-debt', inDebtLedger(today))
  await writeLedger(db, 'usr-edge', edgeLedger(today))
}

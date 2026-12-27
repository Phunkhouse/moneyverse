// The development seed: every state and feature on invented data (inventory: seeds/README.md).
// Runs on a freshly migrated local database only; scripts/db-reset.ts checks the target.
import { sql } from 'drizzle-orm'
import type { Db } from '../src/server/db/client.ts'
import { passkey, session, user } from '../src/server/db/schema.ts'
import { todayInPrague } from '../src/server/money/calendar.ts'
import { fullLedger, historyStart } from './full-ledger.ts'
import { uid, writeLedger } from './helpers.ts'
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
  await writeDevices(db, now)
  if (rates) await writeRates(db, historyStart(today), today)
  await writeLedger(db, 'usr-full', fullLedger(today))
  await writeLedger(db, 'usr-no-entries', noEntriesLedger(today))
  await writeLedger(db, 'usr-first-days', firstDaysLedger(today))
  await writeLedger(db, 'usr-in-debt', inDebtLedger(today))
  await writeLedger(db, 'usr-edge', edgeLedger(today))
}

/** Klára is also signed in on a phone and somewhere unknown, and has two passkeys (MON-136). */
async function writeDevices(db: Db, now: Date) {
  const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000)
  await db.insert(session).values(
    [
      {
        key: 'ses-phone',
        used: 2,
        userAgent:
          'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1',
      },
      { key: 'ses-unknown', used: 12, userAgent: null },
    ].map(({ key, used, userAgent }) => ({
      id: uid(key),
      userId: 'usr-full',
      // Random, so nobody can sign in with a value from the public repository.
      token: crypto.randomUUID(),
      userAgent,
      createdAt: daysAgo(used + 5),
      updatedAt: daysAgo(used),
      expiresAt: daysAgo(used - 30),
    })),
  )
  await db.insert(passkey).values(
    [
      { key: 'pk-named', added: 300, name: '1Password' },
      { key: 'pk-unnamed', added: 40, name: null },
    ].map(({ key, added, name }) => ({
      id: uid(key),
      userId: 'usr-full',
      name,
      publicKey: 'invented',
      credentialID: uid(`${key}-credential`),
      counter: 0,
      deviceType: 'multiDevice',
      backedUp: true,
      createdAt: daysAgo(added),
    })),
  )
}

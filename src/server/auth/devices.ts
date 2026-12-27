// Where a user is signed in, and the passkeys that sign them in (MON-136). Every query is limited to
// the user's own rows. Tokens, addresses and keys never leave this file.
import { getAuthenticatorName } from '@better-auth/passkey'
import { and, desc, eq, exists, gt, ne } from 'drizzle-orm'
import { alias } from 'drizzle-orm/sqlite-core'
import type { Db } from '../db/client.ts'
import { passkey, session } from '../db/schema.ts'

export type SignedInDevice = {
  id: string
  /** The one asking. */
  current: boolean
  /** Such as "Safari · iPhone"; null when the browser did not say. */
  name: string | null
  /** Better Auth notes the use of a session once a day, so this is right to a day. */
  lastUsedAt: Date
}

export type OwnPasskey = {
  id: string
  /** The password manager that keeps it; null when it did not say. */
  name: string | null
  createdAt: Date | null
}

// The first that matches: other browsers name Chrome and Safari too.
const BROWSERS = [
  [/Edg(A|iOS)?\//, 'Edge'],
  [/OPR\//, 'Opera'],
  [/SamsungBrowser\//, 'Samsung Internet'],
  [/Firefox\/|FxiOS\//, 'Firefox'],
  [/Chrome\/|CriOS\//, 'Chrome'],
  [/Safari\//, 'Safari'],
] as const
const SYSTEMS = [
  [/iPhone/, 'iPhone'],
  [/iPad/, 'iPad'],
  [/Android/, 'Android'],
  [/Windows/, 'Windows'],
  [/Macintosh/, 'Mac'],
  [/CrOS/, 'ChromeOS'],
  [/Linux/, 'Linux'],
] as const

/** What a person calls the device. An iPad's Safari says it is a Mac. */
export function deviceName(userAgent: string | null): string | null {
  if (!userAgent) return null
  const names = [BROWSERS, SYSTEMS].flatMap(
    (known) => known.find(([says]) => says.test(userAgent))?.[1] ?? [],
  )
  return names.length > 0 ? names.join(' · ') : null
}

/** Where the user is signed in now: this device, then the last used first. */
export async function listDevices(
  db: Db,
  userId: string,
  currentSessionId: string,
  now = new Date(),
): Promise<SignedInDevice[]> {
  const rows = await db
    .select({
      id: session.id,
      userAgent: session.userAgent,
      lastUsedAt: session.updatedAt,
    })
    .from(session)
    .where(and(eq(session.userId, userId), gt(session.expiresAt, now)))
    .orderBy(desc(session.updatedAt))
  return rows
    .map(({ id, userAgent, lastUsedAt }) => ({
      id,
      current: id === currentSessionId,
      name: deviceName(userAgent),
      lastUsedAt,
    }))
    .sort((a, b) => Number(b.current) - Number(a.current))
}

/** Signs out one other device. Its next request finds no session. False when there was none. */
export async function endSession(
  db: Db,
  userId: string,
  currentSessionId: string,
  sessionId: string,
): Promise<boolean> {
  const ended = await db
    .delete(session)
    .where(
      and(
        eq(session.userId, userId),
        eq(session.id, sessionId),
        ne(session.id, currentSessionId),
      ),
    )
    .returning({ id: session.id })
  return ended.length > 0
}

/** Signs out every device but this one. */
export async function endOtherSessions(
  db: Db,
  userId: string,
  currentSessionId: string,
): Promise<void> {
  await db
    .delete(session)
    .where(and(eq(session.userId, userId), ne(session.id, currentSessionId)))
}

export async function listPasskeys(
  db: Db,
  userId: string,
): Promise<OwnPasskey[]> {
  const rows = await db
    .select({
      id: passkey.id,
      name: passkey.name,
      aaguid: passkey.aaguid,
      createdAt: passkey.createdAt,
    })
    .from(passkey)
    .where(eq(passkey.userId, userId))
    .orderBy(desc(passkey.createdAt))
  return rows.map(({ id, name, aaguid, createdAt }) => ({
    id,
    name: name || (getAuthenticatorName(aaguid) ?? null),
    createdAt,
  }))
}

/**
 * Removes a passkey, so it no longer signs in; devices signed in with it stay so until their
 * session ends. Never the last one, which would lock the user out. False when nothing was removed.
 */
export async function removePasskey(
  db: Db,
  userId: string,
  passkeyId: string,
): Promise<boolean> {
  const other = alias(passkey, 'other')
  // One statement, so two removals at the same time cannot take the last two.
  const removed = await db
    .delete(passkey)
    .where(
      and(
        eq(passkey.userId, userId),
        eq(passkey.id, passkeyId),
        exists(
          db
            .select({ id: other.id })
            .from(other)
            .where(and(eq(other.userId, userId), ne(other.id, passkeyId))),
        ),
      ),
    )
    .returning({ id: passkey.id })
  return removed.length > 0
}

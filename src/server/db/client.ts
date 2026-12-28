import { createClient } from '@libsql/client'
import type { ResultSet } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'
import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core'
import * as schema from './schema.ts'

/** The database or an open transaction on it: what both can do, so queries run on either. */
export type Db = BaseSQLiteDatabase<'async', ResultSet, typeof schema>

/** The database itself, with its client. */
export type Database = ReturnType<typeof createDb>

/**
 * Opens the database. `url` is a Turso `libsql://` URL in production and a `file:` path locally and
 * in tests. In-memory databases are not supported: libSQL opens a new connection per transaction.
 */
export function createDb(url: string, authToken?: string) {
  if (url.includes(':memory:')) {
    throw new Error('In-memory databases are not supported; use a file: URL')
  }
  const client = createClient({ url, authToken: authToken || undefined })
  return drizzle(client, { schema })
}

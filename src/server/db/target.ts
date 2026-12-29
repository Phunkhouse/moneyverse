// Which database a migration may run against. The production migration once went to the local
// file because DATABASE_URL was not set in the terminal (2026-11-28); these checks make that
// mistake fail loudly instead of succeeding against the wrong database.

export type MigrationMode = 'local' | 'production'

export const LOCAL_DEFAULT_URL = 'file:.data/dev.db'

/** Returns the URL to migrate, or throws a message that says what to do instead. */
export function migrationTarget(
  mode: MigrationMode,
  env: Record<string, string | undefined>,
): { url: string; authToken: string | undefined } {
  const url = env.DATABASE_URL?.trim() || undefined
  const authToken = env.DATABASE_AUTH_TOKEN?.trim() || undefined
  if (mode === 'local') {
    if (url && !url.startsWith('file:')) {
      throw new Error(
        'DATABASE_URL points to a remote database. `pnpm db:migrate` is for the local file only; ' +
          'for production use `pnpm db:migrate:prod` (docs/runbook.md).',
      )
    }
    return { url: url ?? LOCAL_DEFAULT_URL, authToken: undefined }
  }
  if (!url) {
    throw new Error(
      'DATABASE_URL is not set in this terminal, so nothing was migrated. Set the production ' +
        'variables first (docs/runbook.md, first deploy step 3).',
    )
  }
  if (!url.startsWith('libsql://')) {
    throw new Error(
      `DATABASE_URL is not a Turso URL (it starts with "${url.split(':')[0]}:"). ` +
        'Nothing was migrated.',
    )
  }
  if (!authToken) {
    throw new Error(
      'DATABASE_AUTH_TOKEN is not set in this terminal. Nothing was migrated.',
    )
  }
  return { url, authToken }
}

/**
 * The file `pnpm db:reset` may replace: a `.db` file directly in .data/, nothing else. Returns its
 * path without the `file:` prefix.
 */
export function resetTarget(env: Record<string, string | undefined>): string {
  const { url } = migrationTarget('local', env)
  const file = url.slice('file:'.length).replace(/^\.\//, '')
  if (!/^\.data\/[\w-]+\.db$/.test(file)) {
    throw new Error(
      'The seed only replaces a database in .data/, such as file:.data/dev.db. Nothing was changed.',
    )
  }
  return file
}

export const PRODUCTION_DATABASE = 'moneyverse'

/** Runs the Turso CLI and returns its trimmed standard output; throws if it fails. */
export type RunTurso = (args: string[]) => string

/**
 * The production target for `pnpm db:migrate:prod`. Variables set in the terminal win; when
 * neither is set, the Turso CLI (already logged in on the owner's machine) supplies the URL and a
 * token that expires after one day, the shortest the CLI offers. Setting only one is an error, so
 * a half-configured terminal never mixes two databases.
 */
export function productionTarget(
  env: Record<string, string | undefined>,
  runTurso: RunTurso,
): { url: string; authToken: string; source: 'terminal' | 'turso-cli' } {
  const url = env.DATABASE_URL?.trim()
  const token = env.DATABASE_AUTH_TOKEN?.trim()
  if (url || token) {
    return {
      ...migrationTarget('production', env),
      authToken: token!,
      source: 'terminal',
    }
  }
  let cliUrl: string
  let cliToken: string
  try {
    cliUrl = runTurso(['db', 'show', PRODUCTION_DATABASE, '--url'])
    cliToken = runTurso([
      'db',
      'tokens',
      'create',
      PRODUCTION_DATABASE,
      '--expiration',
      '1d',
    ])
  } catch (error) {
    throw new Error(
      `Nothing was migrated. ${(error as Error).message}\n` +
        '  You can also set DATABASE_URL and DATABASE_AUTH_TOKEN in this terminal (docs/runbook.md).',
    )
  }
  if (!cliUrl.startsWith('libsql://') || !cliToken || /\s/.test(cliToken)) {
    throw new Error(
      'The Turso CLI returned something unexpected. Nothing was migrated.',
    )
  }
  return { url: cliUrl, authToken: cliToken, source: 'turso-cli' }
}

/** The tables the current schema expects, for the check after migrating. */
export const EXPECTED_TABLES = [
  'user',
  'session',
  'account',
  'verification',
  'passkey',
  'rate_limit',
  'money_account',
  'account_picture',
  'category',
  'money_transaction',
  'month_value',
  'custom_budget',
  'custom_budget_category',
  'custom_budget_amount',
  'forecast',
  'forecast_cost',
  'recurring',
  'recurring_month',
  'user_setting',
  'exchange_rate',
  'exchange_rate_day',
] as const

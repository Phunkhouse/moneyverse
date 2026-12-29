// Environment for the end-to-end tests: a separate database file and a test-only secret.
// Never production values. Invented data only (public repository).
/** Set E2E_PORT when another project's server already uses 3100. */
export const E2E_PORT = Number(process.env.E2E_PORT ?? 3100)
export const E2E_URL = `http://localhost:${E2E_PORT}`
/** Which part of a split run this is (scripts/e2e.ts); each has its own port, database and sessions. */
export const E2E_PART = process.env.E2E_PART ?? ''
const PREFIX = `.data/e2e${E2E_PART && `-part${E2E_PART}`}`
export const E2E_DB_FILE = `${PREFIX}.db`
export const E2E_STATE = `${PREFIX}-state.json`
/** A second invented user with an empty ledger, for importing an export (AC-13). */
export const E2E_STATE_EMPTY = `${PREFIX}-state-empty.json`
/** The same invented ledger as E2E_STATE, for the iPhone project, so the two runs never meet. */
export const E2E_STATE_IPHONE = `${PREFIX}-state-iphone.json`
/** A third invented user with a CZK and a EUR account, for amounts typed in the amount field. */
export const E2E_STATE_CURRENCY = `${PREFIX}-state-currency.json`
/** A user with nothing yet, for the first steps on Přehled. No other test signs in as them. */
export const E2E_STATE_FIRST = `${PREFIX}-state-first.json`
/** A user whose few transactions no test changes, for the sums on Transakce. */
export const E2E_STATE_LIST = `${PREFIX}-state-list.json`
/** 80 days with three entries each and one far older, which no test changes (MON-142). */
export const E2E_STATE_LONG = `${PREFIX}-state-long.json`
/** The same long list, for changing it. */
export const E2E_STATE_LONG_CHANGING = `${PREFIX}-state-long-changing.json`
/** A user of their own for changing the day their month starts on. */
export const E2E_STATE_MONTH = `${PREFIX}-state-month.json`
/** A user of their own for setting budgets. */
export const E2E_STATE_BUDGETS = `${PREFIX}-state-budgets.json`
/** A user of their own for recurring payments. */
export const E2E_STATE_RECURRING = `${PREFIX}-state-recurring.json`
/** A user of their own for showing totals in dollars. */
export const E2E_STATE_DISPLAY = `${PREFIX}-state-display.json`
/** A user of their own with investments that ask for values at different times. */
export const E2E_STATE_REMINDERS = `${PREFIX}-state-reminders.json`
export const E2E_STATE_ARCHIVED = `${PREFIX}-state-archived.json`
/** Old entries on archived accounts and in an archived category, for correcting them. */
export const E2E_STATE_CORRECTING = `${PREFIX}-state-correcting.json`
/** Three accounts for the everyday balance (ADR 0020). */
export const E2E_STATE_EVERYDAY = `${PREFIX}-state-everyday.json`
/** A user of their own with accounts to put in order. */
export const E2E_STATE_ORDER = `${PREFIX}-state-order.json`
/** A user of their own with accounts to delete. */
export const E2E_STATE_DELETING = `${PREFIX}-state-deleting.json`
export const E2E_STATE_TYPES = `${PREFIX}-state-types.json`
export const E2E_STATE_CLOSED = `${PREFIX}-state-closed.json`
/** A user of their own for entries made without a connection. */
export const E2E_STATE_OFFLINE = `${PREFIX}-state-offline.json`
/** A user of their own for accounts with their own picture. */
export const E2E_STATE_PICTURES = `${PREFIX}-state-pictures.json`
/** A user of their own with subcategories. */
export const E2E_STATE_SUBCATEGORIES = `${PREFIX}-state-subcategories.json`
/** A user of their own with spending in subcategories, for totals and budgets. */
export const E2E_STATE_PARTS = `${PREFIX}-state-parts.json`
/** A user who chose no language, with something on every screen, named in English. */
export const E2E_STATE_ENGLISH = `${PREFIX}-state-english.json`
/** The same with Czech chosen and Czech names. */
export const E2E_STATE_CZECH = `${PREFIX}-state-czech.json`
/** A user of their own for changing the language. */
export const E2E_STATE_LANGUAGE = `${PREFIX}-state-language.json`
/** A user of their own with past descriptions, for quick add's search. */
export const E2E_STATE_DESCRIPTIONS = `${PREFIX}-state-descriptions.json`
/** The same user on two devices, one of them lost, with two passkeys (MON-136). */
export const E2E_STATE_DEVICES = `${PREFIX}-state-devices.json`
export const E2E_STATE_LOST = `${PREFIX}-state-lost.json`
/** The token of an invite for a user who already has a passkey. */
export const E2E_INVITE_FILE = `${PREFIX}-invite.txt`
/** The same for another user, whose passkey does not always verify them (MON-138). */
export const E2E_INVITE_UNVERIFIED_FILE = `${PREFIX}-invite-unverified.txt`
/** A user of their own for changing how numbers are written, with something on every screen. */
export const E2E_STATE_NUMBERS = `${PREFIX}-state-numbers.json`
/** A user of their own with forecasts (R-36). */
export const E2E_STATE_FORECASTS = `${PREFIX}-state-forecasts.json`
/** An invented commit. */
export const E2E_COMMIT = '0123456789abcdef0123456789abcdef01234567'

export const E2E_ENV = {
  DATABASE_URL: `file:${E2E_DB_FILE}`,
  DATABASE_AUTH_TOKEN: '',
  BETTER_AUTH_SECRET: 'e2e-only-secret-not-used-anywhere-else-0123456789',
  BETTER_AUTH_URL: E2E_URL,
  // The commit Settings shows, as Vercel would name it.
  VERCEL_GIT_COMMIT_SHA: E2E_COMMIT,
  VERCEL_GIT_COMMIT_MESSAGE: 'feat: an invented change (#123)',
}

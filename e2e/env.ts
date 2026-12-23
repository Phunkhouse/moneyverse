// Environment for the end-to-end tests: a separate database file and a test-only secret.
// Never production values. Invented data only (public repository).
/** Set E2E_PORT when another project's server already uses 3100. */
export const E2E_PORT = Number(process.env.E2E_PORT ?? 3100)
export const E2E_URL = `http://localhost:${E2E_PORT}`
export const E2E_DB_FILE = '.data/e2e.db'
export const E2E_STATE = '.data/e2e-state.json'
/** A second invented user with an empty ledger, for importing an export (AC-13). */
export const E2E_STATE_EMPTY = '.data/e2e-state-empty.json'
/** The same invented ledger as E2E_STATE, for the iPhone project, so the two runs never meet. */
export const E2E_STATE_IPHONE = '.data/e2e-state-iphone.json'
/** A third invented user with a CZK and a EUR account, for amounts typed in the amount field. */
export const E2E_STATE_CURRENCY = '.data/e2e-state-currency.json'
/** A user with nothing yet, for the first steps on Přehled. No other test signs in as them. */
export const E2E_STATE_FIRST = '.data/e2e-state-first.json'
/** A user whose few transactions no test changes, for the sums on Transakce. */
export const E2E_STATE_LIST = '.data/e2e-state-list.json'
/** A user of their own for changing the day their month starts on. */
export const E2E_STATE_MONTH = '.data/e2e-state-month.json'
/** A user of their own for setting budgets. */
export const E2E_STATE_BUDGETS = '.data/e2e-state-budgets.json'
/** A user of their own for recurring payments. */
export const E2E_STATE_RECURRING = '.data/e2e-state-recurring.json'
/** A user of their own for showing totals in dollars. */
export const E2E_STATE_DISPLAY = '.data/e2e-state-display.json'
/** A user of their own with investments that ask for values at different times. */
export const E2E_STATE_REMINDERS = '.data/e2e-state-reminders.json'
export const E2E_STATE_ARCHIVED = '.data/e2e-state-archived.json'
export const E2E_STATE_TYPES = '.data/e2e-state-types.json'
export const E2E_STATE_CLOSED = '.data/e2e-state-closed.json'
/** A user of their own for entries made without a connection. */
export const E2E_STATE_OFFLINE = '.data/e2e-state-offline.json'
/** A user of their own for accounts with their own picture. */
export const E2E_STATE_PICTURES = '.data/e2e-state-pictures.json'
/** A user of their own with subcategories. */
export const E2E_STATE_SUBCATEGORIES = '.data/e2e-state-subcategories.json'
/** A user of their own with spending in subcategories, for totals and budgets. */
export const E2E_STATE_PARTS = '.data/e2e-state-parts.json'
/** A user who chose no language, with something on every screen, named in English. */
export const E2E_STATE_ENGLISH = '.data/e2e-state-english.json'
/** The same with Czech chosen and Czech names. */
export const E2E_STATE_CZECH = '.data/e2e-state-czech.json'
/** A user of their own for changing the language. */
export const E2E_STATE_LANGUAGE = '.data/e2e-state-language.json'
export const E2E_ENV = {
  DATABASE_URL: `file:${E2E_DB_FILE}`,
  DATABASE_AUTH_TOKEN: '',
  BETTER_AUTH_SECRET: 'e2e-only-secret-not-used-anywhere-else-0123456789',
  BETTER_AUTH_URL: E2E_URL,
}

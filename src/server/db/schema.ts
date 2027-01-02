// Database schema. The tables below are the ones Better Auth 1.7 needs with the passkey plugin and
// database rate limiting, written by hand from `getAuthTables` (better-auth/db). Property names must
// match Better Auth's field names; the drizzle adapter maps them. The money tables follow them
// (ADR 0005).
import { sql } from 'drizzle-orm'
import {
  blob,
  check,
  foreignKey,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  unique,
  uniqueIndex,
  type AnySQLiteColumn,
} from 'drizzle-orm/sqlite-core'
import { LANGUAGES, NUMBER_FORMATS } from '../language.ts'
import {
  CURRENCIES,
  COLORS,
  VALUE_REMINDERS,
  ICONS,
  ACCOUNT_TYPES,
} from '../money/types.ts'

const createdAt = () =>
  integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)

const updatedAt = () =>
  integer('updated_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .$onUpdate(() => new Date())

export const user = sqliteTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: integer('email_verified', { mode: 'boolean' })
    .notNull()
    .default(false),
  image: text('image'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

export const session = sqliteTable(
  'session',
  {
    id: text('id').primaryKey(),
    expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
    token: text('token').notNull().unique(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
  },
  (table) => [index('session_user_id_idx').on(table.userId)],
)

// Unused while sign-in is passkey-only; Better Auth expects the table to exist.
export const account = sqliteTable(
  'account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: integer('access_token_expires_at', {
      mode: 'timestamp_ms',
    }),
    refreshTokenExpiresAt: integer('refresh_token_expires_at', {
      mode: 'timestamp_ms',
    }),
    scope: text('scope'),
    password: text('password'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index('account_user_id_idx').on(table.userId)],
)

// Short-lived values: WebAuthn challenges and invites. Identifiers are stored hashed
// (`verification.storeIdentifier: 'hashed'` in the auth config).
export const verification = sqliteTable(
  'verification',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index('verification_identifier_idx').on(table.identifier)],
)

export const passkey = sqliteTable(
  'passkey',
  {
    id: text('id').primaryKey(),
    name: text('name'),
    publicKey: text('public_key').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    credentialID: text('credential_id').notNull(),
    counter: integer('counter').notNull(),
    deviceType: text('device_type').notNull(),
    backedUp: integer('backed_up', { mode: 'boolean' }).notNull(),
    transports: text('transports'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }),
    aaguid: text('aaguid'),
  },
  (table) => [
    index('passkey_user_id_idx').on(table.userId),
    index('passkey_credential_id_idx').on(table.credentialID),
  ],
)

export const rateLimit = sqliteTable('rate_limit', {
  id: text('id').primaryKey(),
  key: text('key').notNull().unique(),
  count: integer('count').notNull(),
  lastRequest: integer('last_request').notNull(),
})

// ---- Money (ADR 0003, ADR 0005) ----
// Amounts are integer minor units in the account's currency. Every row carries its owner's user id;
// composite foreign keys on (id, user_id) stop a row from pointing at another user's account or
// category even if application code got it wrong.

export const moneyAccount = sqliteTable(
  'money_account',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    type: text('type', { enum: ACCOUNT_TYPES }).notNull(),
    currency: text('currency', { enum: ['CZK', 'EUR', 'USD'] }).notNull(),
    // Signed: a card's debt is negative. For value-tracked types it is the value until the first
    // monthly value.
    openingBalanceMinor: integer('opening_balance_minor').notNull().default(0),
    openedOn: text('opened_on').notNull(),
    // Both from the sets in types.ts, checked by the ledger and not here, as a category's icon.
    icon: text('icon', { enum: ICONS }).notNull().default('wallet'),
    color: text('color', { enum: COLORS }).notNull().default('ochre'),
    // How often a value-tracked account asks for its value (R-9); the others ignore it.
    valueReminder: text('value_reminder', { enum: VALUE_REMINDERS })
      .notNull()
      .default('monthly'),
    // The user's own order (MON-72, account-order.ts), lowest first and accounts without one last: on
    // Účty within the account's group, and on Přehled, which picks accounts itself while none has one.
    position: integer('position'),
    overviewPosition: integer('overview_position'),
    // Whether it counts in the everyday balance (ADR 0020); empty follows the type.
    // isEveryday() in types.ts works it out.
    everyday: integer('everyday', { mode: 'boolean' }),
    archived: integer('archived', { mode: 'boolean' }).notNull().default(false),
    // Deleted with its history (ADR 0018). The row stays, emptied, only while transfers with other
    // accounts point at it; only listDeletedAccounts() in ledger.ts reads it.
    deleted: integer('deleted', { mode: 'boolean' }).notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    unique('money_account_id_user_unique').on(table.id, table.userId),
    index('money_account_user_idx').on(table.userId),
  ],
)

// An account's own picture instead of its drawn icon (R-29, ADR 0013): a small WebP made by
// pictures.ts. Apart from the account, so that lists read only its hash.
export const accountPicture = sqliteTable(
  'account_picture',
  {
    accountId: text('account_id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    data: blob('data', { mode: 'buffer' }).notNull(),
    hash: text('hash').notNull(),
    website: text('website'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    foreignKey({
      columns: [table.accountId, table.userId],
      foreignColumns: [moneyAccount.id, moneyAccount.userId],
    }).onDelete('cascade'),
    index('account_picture_user_idx').on(table.userId),
  ],
)

export const category = sqliteTable(
  'category',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    kind: text('kind', { enum: ['expense', 'income'] }).notNull(),
    name: text('name').notNull(),
    // The name folded for comparison in code (lower case in Czech, NFC): SQLite's lower() only
    // folds ASCII, so "Jídlo" and "JÍDLO" would otherwise both be allowed. Every insert or
    // rename must set it through nameKey() in src/server/money/ledger.ts (seeds and imports too);
    // the '' default exists only for the migration.
    nameKey: text('name_key').notNull().default(''),
    // One of the set in types.ts, checked by the ledger. No check in the database: adding one
    // would rebuild the table, and again for every new icon.
    icon: text('icon', { enum: ICONS }).notNull().default('tag'),
    // Empty until one is chosen (ADR 0019): categoryColor() in types.ts says what shows then.
    color: text('color', { enum: COLORS }),
    // Its own state only: a subcategory is also archived while its main category is, which
    // listCategories() in ledger.ts works out.
    archived: integer('archived', { mode: 'boolean' }).notNull().default(false),
    // The main category of a subcategory, one level deep (ADR 0014); null for a main one. The key
    // checks only that it exists: a fuller one would rebuild this table, which transactions, budgets
    // and recurring payments point at. The ledger checks the user, the kind and the level.
    parentId: text('parent_id').references((): AnySQLiteColumn => category.id),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    unique('category_id_user_unique').on(table.id, table.userId),
    unique('category_id_user_kind_unique').on(
      table.id,
      table.userId,
      table.kind,
    ),
    // A name once among the main categories, and once under each of them.
    uniqueIndex('category_main_name_key_unique')
      .on(table.userId, table.kind, table.nameKey)
      .where(sql`${table.parentId} is null`),
    uniqueIndex('category_parent_name_key_unique').on(
      table.parentId,
      table.nameKey,
    ),
  ],
)

export const moneyTransaction = sqliteTable(
  'money_transaction',
  {
    // Chosen by the client before saving, so a repeated save is recognised (idempotency).
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    kind: text('kind', { enum: ['expense', 'income', 'transfer'] }).notNull(),
    date: text('date').notNull(),
    accountId: text('account_id').notNull(),
    // Always positive; the kind decides the direction.
    amountMinor: integer('amount_minor').notNull(),
    categoryId: text('category_id'),
    // A denormalised copy of the category's kind, so the composite key can require it to match.
    categoryKind: text('category_kind', { enum: ['expense', 'income'] }),
    toAccountId: text('to_account_id'),
    // The amount that arrived, in the target account's currency (both amounts are kept).
    toAmountMinor: integer('to_amount_minor'),
    what: text('what'),
    note: text('note'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    foreignKey({
      columns: [table.accountId, table.userId],
      foreignColumns: [moneyAccount.id, moneyAccount.userId],
    }),
    foreignKey({
      columns: [table.toAccountId, table.userId],
      foreignColumns: [moneyAccount.id, moneyAccount.userId],
    }),
    foreignKey({
      columns: [table.categoryId, table.userId, table.categoryKind],
      foreignColumns: [category.id, category.userId, category.kind],
    }),
    index('money_transaction_user_date_idx').on(table.userId, table.date),
    index('money_transaction_account_idx').on(table.accountId),
    index('money_transaction_to_account_idx').on(table.toAccountId),
    index('money_transaction_category_idx').on(table.categoryId),
    check('money_transaction_amount_positive', sql`${table.amountMinor} > 0`),
    check(
      'money_transaction_shape',
      sql`(${table.kind} = 'transfer' and ${table.toAccountId} is not null and ${table.toAmountMinor} > 0 and ${table.categoryId} is null and ${table.toAccountId} <> ${table.accountId})
        or (${table.kind} <> 'transfer' and ${table.toAccountId} is null and ${table.toAmountMinor} is null and ${table.categoryId} is not null and ${table.categoryKind} = ${table.kind})`,
    ),
  ],
)

// One value per value-tracked account per month (R-8). Months without a row carry the last value.
export const monthValue = sqliteTable(
  'month_value',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accountId: text('account_id').notNull(),
    month: text('month').notNull(),
    valueMinor: integer('value_minor').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    foreignKey({
      columns: [table.accountId, table.userId],
      foreignColumns: [moneyAccount.id, moneyAccount.userId],
    }).onDelete('cascade'),
    unique('month_value_account_month_unique').on(table.accountId, table.month),
    index('month_value_user_idx').on(table.userId),
  ],
)

// What some categories may cost together in a month, in CZK (R-14, ADR 0021), with a look of its own.
export const customBudget = sqliteTable(
  'custom_budget',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    // Checked by budgets.ts, as a category's are by the ledger.
    icon: text('icon', { enum: ICONS }).notNull(),
    color: text('color', { enum: COLORS }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    unique('custom_budget_id_user_unique').on(table.id, table.userId),
    index('custom_budget_user_idx').on(table.userId),
  ],
)

// The categories put in a budget. The category is the key, so it is in one budget at most. A main one
// covers its subcategories too, except those with a row of their own.
export const customBudgetCategory = sqliteTable(
  'custom_budget_category',
  {
    categoryId: text('category_id').primaryKey(),
    budgetId: text('budget_id').notNull(),
    userId: text('user_id').notNull(),
    // Always 'expense': the composite key then refuses an income category.
    categoryKind: text('category_kind', { enum: ['expense'] })
      .notNull()
      .default('expense'),
  },
  (table) => [
    foreignKey({
      columns: [table.budgetId, table.userId],
      foreignColumns: [customBudget.id, customBudget.userId],
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.categoryId, table.userId, table.categoryKind],
      foreignColumns: [category.id, category.userId, category.kind],
    }).onDelete('cascade'),
    index('custom_budget_category_budget_idx').on(table.budgetId),
    index('custom_budget_category_user_idx').on(table.userId),
    check(
      'custom_budget_category_kind',
      sql`${table.categoryKind} = 'expense'`,
    ),
  ],
)

// A budget's amount from a month until its next row, so earlier months keep theirs; 0 ends it.
export const customBudgetAmount = sqliteTable(
  'custom_budget_amount',
  {
    budgetId: text('budget_id').notNull(),
    userId: text('user_id').notNull(),
    validFrom: text('valid_from').notNull(),
    amountMinor: integer('amount_minor').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.budgetId, table.validFrom] }),
    foreignKey({
      columns: [table.budgetId, table.userId],
      foreignColumns: [customBudget.id, customBudget.userId],
    }).onDelete('cascade'),
    index('custom_budget_amount_user_idx').on(table.userId),
    check('custom_budget_amount_minor', sql`${table.amountMinor} >= 0`),
  ],
)

// What a category's spending over a period is compared with (R-36, ADR 0024). Spending is never stored.
export const forecast = sqliteTable(
  'forecast',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    categoryId: text('category_id').notNull(),
    // Always 'expense': the composite key then refuses an income category.
    categoryKind: text('category_kind', { enum: ['expense'] })
      .notNull()
      .default('expense'),
    comparedWith: text('compared_with').notNull(),
    startsOn: text('starts_on').notNull(),
    months: integer('months').notNull(),
    // Starts again when it ends: its rounds are worked out from `startsOn`.
    repeats: integer('repeats', { mode: 'boolean' }).notNull().default(false),
    // The day repeating was switched off: the round it is in is the last one. Null without rounds to keep.
    stoppedOn: text('stopped_on'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    unique('forecast_id_user_unique').on(table.id, table.userId),
    foreignKey({
      columns: [table.categoryId, table.userId, table.categoryKind],
      foreignColumns: [category.id, category.userId, category.kind],
    }).onDelete('cascade'),
    index('forecast_user_idx').on(table.userId),
    index('forecast_category_idx').on(table.categoryId),
    check('forecast_category_kind', sql`${table.categoryKind} = 'expense'`),
    check('forecast_months', sql`${table.months} between 1 and 24`),
  ],
)

// The cost to beat in CZK for the rounds that start on a day or later, until the next row, so a
// finished round keeps the cost it was measured by.
export const forecastCost = sqliteTable(
  'forecast_cost',
  {
    forecastId: text('forecast_id').notNull(),
    userId: text('user_id').notNull(),
    validFrom: text('valid_from').notNull(),
    amountMinor: integer('amount_minor').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.forecastId, table.validFrom] }),
    foreignKey({
      columns: [table.forecastId, table.userId],
      foreignColumns: [forecast.id, forecast.userId],
    }).onDelete('cascade'),
    index('forecast_cost_user_idx').on(table.userId),
    check('forecast_cost_amount_minor', sql`${table.amountMinor} > 0`),
  ],
)

// A payment, income or transfer that repeats (R-15, ADR 0010). It never becomes a transaction by
// itself. Its day is the day of `startsOn`, or the last one of a shorter month.
export const recurring = sqliteTable(
  'recurring',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    kind: text('kind', { enum: ['expense', 'income', 'transfer'] }).notNull(),
    accountId: text('account_id').notNull(),
    amountMinor: integer('amount_minor').notNull(),
    categoryId: text('category_id'),
    categoryKind: text('category_kind', { enum: ['expense', 'income'] }),
    toAccountId: text('to_account_id'),
    toAmountMinor: integer('to_amount_minor'),
    everyMonths: integer('every_months').notNull(),
    startsOn: text('starts_on').notNull(),
    // Confirmed without a tap once this time has passed on the due day, Czech time as `12:00`, for
    // the days from `automaticFrom` on. Both are null when it waits for a tap (ADR 0010).
    automaticAt: text('automatic_at'),
    automaticFrom: text('automatic_from'),
    // Ended: nothing more is due; what was confirmed or skipped stays.
    ended: integer('ended', { mode: 'boolean' }).notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    unique('recurring_id_user_unique').on(table.id, table.userId),
    foreignKey({
      columns: [table.accountId, table.userId],
      foreignColumns: [moneyAccount.id, moneyAccount.userId],
    }),
    foreignKey({
      columns: [table.toAccountId, table.userId],
      foreignColumns: [moneyAccount.id, moneyAccount.userId],
    }),
    foreignKey({
      columns: [table.categoryId, table.userId, table.categoryKind],
      foreignColumns: [category.id, category.userId, category.kind],
    }),
    index('recurring_user_idx').on(table.userId),
    check('recurring_amount_positive', sql`${table.amountMinor} > 0`),
    check('recurring_every', sql`${table.everyMonths} between 1 and 120`),
    check(
      'recurring_shape',
      sql`(${table.kind} = 'transfer' and ${table.toAccountId} is not null and ${table.toAmountMinor} > 0 and ${table.categoryId} is null and ${table.toAccountId} <> ${table.accountId})
        or (${table.kind} <> 'transfer' and ${table.toAccountId} is null and ${table.toAmountMinor} is null and ${table.categoryId} is not null and ${table.categoryKind} = ${table.kind})`,
    ),
  ],
)

// What was decided about a recurring payment in a calendar month: confirmed as a transaction, or
// skipped (R-16, R-30). The key allows one decision a month, so confirming twice records one.
export const recurringMonth = sqliteTable(
  'recurring_month',
  {
    recurringId: text('recurring_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    month: text('month').notNull(),
    dueOn: text('due_on').notNull(),
    // Null when skipped. Not a foreign key: once the transaction is deleted the payment is
    // unconfirmed again, and Undo, which saves it under the same id, confirms it again.
    transactionId: text('transaction_id'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    primaryKey({ columns: [table.recurringId, table.month] }),
    foreignKey({
      columns: [table.recurringId, table.userId],
      foreignColumns: [recurring.id, recurring.userId],
    }).onDelete('cascade'),
    uniqueIndex('recurring_month_transaction_unique').on(table.transactionId),
    index('recurring_month_user_idx').on(table.userId),
  ],
)

// Settings that follow the user to every device; without a row, the defaults apply. `monthStart` is
// the day their month starts on: 1 is the calendar month, 31 the last day (R-31, ADR 0008).
// `displayCurrency` is what totals are shown in (R-23, ADR 0011). `language` is empty until the user
// chooses one (R-25, ADR 0016), and so is `numberFormat`, which only English uses (MON-112).
export const userSetting = sqliteTable(
  'user_setting',
  {
    userId: text('user_id')
      .primaryKey()
      .references(() => user.id, { onDelete: 'cascade' }),
    monthStart: integer('month_start').notNull().default(1),
    displayCurrency: text('display_currency', { enum: CURRENCIES })
      .notNull()
      .default('CZK'),
    language: text('language', { enum: LANGUAGES }),
    numberFormat: text('number_format', { enum: NUMBER_FORMATS }),
    /** The month whose values reminder was closed (R-9); a later month's shows again. */
    remindersClosedFor: text('reminders_closed_for'),
    /** Net worth and its charts count archived accounts too (MON-68). */
    includeArchived: integer('include_archived', { mode: 'boolean' })
      .notNull()
      .default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    check(
      'user_setting_month_start',
      sql`${table.monthStart} between 1 and 28 or ${table.monthStart} = 31`,
    ),
  ],
)

// ČNB daily rates, shared by all users (public data). `rateMilli` is CZK in thousandths for
// `amount` units of the currency, exactly as ČNB publishes it (three decimals).
export const exchangeRate = sqliteTable(
  'exchange_rate',
  {
    validFor: text('valid_for').notNull(),
    currency: text('currency', { enum: ['EUR', 'USD'] }).notNull(),
    amount: integer('amount').notNull(),
    rateMilli: integer('rate_milli').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.validFor, table.currency] }),
    check(
      'exchange_rate_positive',
      sql`${table.amount} > 0 and ${table.rateMilli} > 0`,
    ),
  ],
)

// Which ČNB list applies to each calendar day that has been checked: the day's own list, or for a
// weekend or holiday the previous one. A day missing here converts at the last known rate, marked.
export const exchangeRateDay = sqliteTable('exchange_rate_day', {
  day: text('day').primaryKey(),
  validFor: text('valid_for').notNull(),
})

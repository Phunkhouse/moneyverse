// Prepares the end-to-end run: a fresh migrated database, an invented user with a session (the
// passkey ceremony itself cannot run headless), and a few invented accounts and categories.
import type {
  AccountType,
  IconName,
  Currency,
} from '../src/server/money/types.ts'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { eq } from 'drizzle-orm'
import { migrate } from 'drizzle-orm/libsql/migrator'
import { createAuth } from '../src/server/auth/auth.ts'
import { signedSessionValue } from '../src/server/auth/dev-sign-in.ts'
import { createInvite } from '../src/server/auth/invites.ts'
import { createDb } from '../src/server/db/client.ts'
import {
  createAccount,
  createCategory,
  createTransaction,
  setLanguage,
  setMonthValue,
  updateAccount,
  updateCategory,
} from '../src/server/money/ledger.ts'
import { createRecurring } from '../src/server/money/recurring.ts'
import { saveBudget } from '../src/server/money/budgets.ts'
import { saveForecast } from '../src/server/money/forecasts.ts'
import {
  exchangeRate,
  exchangeRateDay,
  passkey,
  session,
} from '../src/server/db/schema.ts'
import {
  addDays,
  addMonths,
  monthsAfter,
  todayInPrague,
} from '../src/server/money/calendar.ts'
import {
  E2E_DB_FILE,
  E2E_ENV,
  E2E_STATE,
  E2E_STATE_BUDGETS,
  E2E_STATE_CORRECTING,
  E2E_STATE_CURRENCY,
  E2E_INVITE_FILE,
  E2E_INVITE_UNVERIFIED_FILE,
  E2E_STATE_CZECH,
  E2E_STATE_DEVICES,
  E2E_STATE_LOST,
  E2E_STATE_DESCRIPTIONS,
  E2E_STATE_DISPLAY,
  E2E_STATE_EMPTY,
  E2E_STATE_ENGLISH,
  E2E_STATE_FIRST,
  E2E_STATE_FORECASTS,
  E2E_STATE_LANGUAGE,
  E2E_STATE_NUMBERS,
  E2E_STATE_LIST,
  E2E_STATE_LONG,
  E2E_STATE_LONG_CHANGING,
  E2E_STATE_MONTH,
  E2E_STATE_OFFLINE,
  E2E_STATE_PICTURES,
  E2E_STATE_RECURRING,
  E2E_STATE_CLOSED,
  E2E_STATE_TYPES,
  E2E_STATE_ARCHIVED,
  E2E_STATE_EVERYDAY,
  E2E_STATE_DELETING,
  E2E_STATE_ORDER,
  E2E_STATE_REMINDERS,
  E2E_STATE_SUBCATEGORIES,
  E2E_STATE_PARTS,
  E2E_STATE_IPHONE,
  E2E_URL,
} from './env.ts'

export default async function globalSetup() {
  await mkdir('.data', { recursive: true })
  await rm(E2E_DB_FILE, { force: true })
  const db = createDb(E2E_ENV.DATABASE_URL)
  await migrate(db, { migrationsFolder: 'drizzle' })

  const auth = createAuth({
    db,
    baseURL: E2E_URL,
    secret: E2E_ENV.BETTER_AUTH_SECRET,
    rateLimit: false,
  })
  const { internalAdapter } = await auth.$context
  const emptyUser = await internalAdapter.createUser(
    {
      email: 'e2e-empty@example.test',
      name: 'Prázdný uživatel',
      emailVerified: false,
    },
    { method: 'e2e-setup' },
  )
  await writeState(E2E_STATE_EMPTY, await signedSession(emptyUser.id))
  const firstUser = await internalAdapter.createUser(
    {
      email: 'first@example.test',
      name: 'První uživatel',
      emailVerified: false,
    },
    { method: 'e2e-setup' },
  )
  await writeState(E2E_STATE_FIRST, await signedSession(firstUser.id))

  async function signedSession(userId: string) {
    const value = await signedSessionValue(
      auth,
      E2E_ENV.BETTER_AUTH_SECRET,
      userId,
    )
    const check = await auth.api.getSession({
      headers: new Headers({ cookie: `better-auth.session_token=${value}` }),
    })
    if (!check) throw new Error('e2e session cookie is not accepted')
    return value
  }

  // Signed in on this device, on a lost phone and somewhere unknown, with two passkeys (MON-136).
  const devicesUser = await internalAdapter.createUser(
    {
      email: 'e2e-devices@example.test',
      name: 'Uživatel se ztraceným telefonem',
      emailVerified: false,
    },
    { method: 'e2e-setup' },
  )
  await signedSession(devicesUser.id)
  const lost = await signedSession(devicesUser.id)
  await writeState(E2E_STATE_LOST, lost)
  await db
    .update(session)
    .set({
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1',
    })
    .where(eq(session.token, decodeURIComponent(lost).split('.')[0]))
  await writeState(E2E_STATE_DEVICES, await signedSession(devicesUser.id))
  await addPasskey(devicesUser.id, 'lost', '2026-01-05')
  await addPasskey(devicesUser.id, 'kept', '2026-02-10')

  // Accept an invite for another passkey in the browser: one removes that passkey again, the other
  // has a device that does not always check who holds it (MON-138).
  for (const [name, file] of [
    ['passkey', E2E_INVITE_FILE],
    ['unverified', E2E_INVITE_UNVERIFIED_FILE],
  ] as const) {
    const invited = await internalAdapter.createUser(
      {
        email: `e2e-${name}@example.test`,
        name: 'Uživatel s dalším klíčem',
        emailVerified: false,
      },
      { method: 'e2e-setup' },
    )
    await addPasskey(invited.id, 'first', '2026-01-05')
    const { token } = await createInvite(internalAdapter, {
      email: invited.email,
      name: invited.name,
      existingUserId: invited.id,
    })
    await writeFile(file, token)
  }

  async function addPasskey(userId: string, key: string, day: string) {
    await db.insert(passkey).values({
      id: crypto.randomUUID(),
      userId,
      publicKey: 'invented',
      credentialID: `${userId}-${key}`,
      counter: 0,
      deviceType: 'multiDevice',
      backedUp: true,
      createdAt: new Date(`${day}T12:00:00Z`),
    })
  }

  // The same invented ledger twice: each Playwright project changes its own (playwright.config.ts).
  await seededUser('e2e@example.test', E2E_STATE)
  await seededUser('e2e-iphone@example.test', E2E_STATE_IPHONE)

  // Amounts typed in the amount field (opening balance, a transfer into another currency), on a
  // ledger of their own so the shared one's totals stay as the other tests expect.
  const currencyUser = await internalAdapter.createUser(
    {
      email: 'e2e-currency@example.test',
      name: 'Uživatel s eury',
      emailVerified: false,
    },
    { method: 'e2e-setup' },
  )
  await createAccount(db, currencyUser.id, {
    name: 'Běžný účet',
    type: 'checking',
    currency: 'CZK',
    openingBalanceMinor: 5_000_000,
    openedOn: '2026-01-01',
  })
  await createAccount(db, currencyUser.id, {
    name: 'Cesty',
    type: 'checking',
    currency: 'EUR',
    openedOn: '2026-01-01',
  })
  // Archived accounts and a category, for the folded "Archivované" sections.
  const oldCard = await createAccount(db, currencyUser.id, {
    name: 'Stará karta',
    type: 'checking',
    currency: 'CZK',
    openedOn: '2026-01-01',
  })
  await updateAccount(db, currencyUser.id, oldCard.id, { archived: true })
  // An archived investment, which takes no new monthly values.
  const oldFund = await createAccount(db, currencyUser.id, {
    name: 'Starý fond',
    type: 'managed_fund',
    currency: 'CZK',
    openingBalanceMinor: 1_200_000,
    openedOn: '2026-01-01',
  })
  await updateAccount(db, currencyUser.id, oldFund.id, { archived: true })
  const cinema = await createCategory(db, currencyUser.id, {
    kind: 'expense',
    name: 'Kino',
  })
  await updateCategory(db, currencyUser.id, cinema.id, { archived: true })
  await writeState(E2E_STATE_CURRENCY, await signedSession(currencyUser.id))

  // Investments that ask for their values at different times (R-9).
  const remindersUser = await internalAdapter.createUser(
    {
      email: 'e2e-reminders@example.test',
      name: 'Uživatel s investicemi',
      emailVerified: false,
    },
    { method: 'e2e-setup' },
  )
  for (const [name, valueReminder] of [
    ['Fond měsíční', 'monthly'],
    ['Penzijní spoření', 'half_yearly'],
    ['Sbírka mincí', 'never'],
  ] as const) {
    const { id } = await createAccount(db, remindersUser.id, {
      name,
      type: 'managed_fund',
      currency: 'CZK',
      openingBalanceMinor: 1_000_000,
      openedOn: '2026-01-01',
      valueReminder,
    })
    await setMonthValue(db, remindersUser.id, {
      accountId: id,
      month: addMonths(todayInPrague().slice(0, 7), -2),
      valueMinor: 1_100_000,
    })
  }
  await writeState(E2E_STATE_REMINDERS, await signedSession(remindersUser.id))

  // One due investment, whose reminder a test closes (MON-73).
  const closingUser = await internalAdapter.createUser(
    {
      email: 'e2e-closing@example.test',
      name: 'Uživatel, který zavírá připomínku',
      emailVerified: false,
    },
    { method: 'e2e-setup' },
  )
  await createAccount(db, closingUser.id, {
    name: 'Fond',
    type: 'managed_fund',
    currency: 'CZK',
    openingBalanceMinor: 1_000_000,
    openedOn: '2026-01-01',
  })
  await writeState(E2E_STATE_CLOSED, await signedSession(closingUser.id))

  // A fund worth more than its opening value, whose type a test changes (MON-69).
  const typesUser = await internalAdapter.createUser(
    {
      email: 'e2e-types@example.test',
      name: 'Uživatel, který mění typ účtu',
      emailVerified: false,
    },
    { method: 'e2e-setup' },
  )
  const changing = await createAccount(db, typesUser.id, {
    name: 'Fond',
    type: 'managed_fund',
    currency: 'CZK',
    openingBalanceMinor: 1_000_000,
    openedOn: '2026-01-01',
  })
  await setMonthValue(db, typesUser.id, {
    accountId: changing.id,
    month: addMonths(todayInPrague().slice(0, 7), -1),
    valueMinor: 1_200_000,
  })
  await writeState(E2E_STATE_TYPES, await signedSession(typesUser.id))

  // An archived account with money left and spending this month (MON-68).
  const archivedUser = await internalAdapter.createUser(
    {
      email: 'e2e-archived@example.test',
      name: 'Uživatel s archivovaným účtem',
      emailVerified: false,
    },
    { method: 'e2e-setup' },
  )
  const [, leftOver] = await Promise.all(
    (
      [
        ['Běžný účet', 5_000_000],
        ['Staré spoření', 1_250_000],
        // In the same group, which then says that it includes an archived account.
        ['Nové spoření', 0],
      ] as const
    ).map(([name, openingBalanceMinor], i) =>
      createAccount(db, archivedUser.id, {
        name,
        type: i === 0 ? 'checking' : 'savings',
        currency: 'CZK',
        openingBalanceMinor,
        openedOn: '2026-01-01',
      }),
    ),
  )
  const spentOn = await createCategory(db, archivedUser.id, {
    kind: 'expense',
    name: 'Jídlo',
  })
  await createTransaction(db, archivedUser.id, crypto.randomUUID(), {
    kind: 'expense',
    date: todayInPrague(),
    accountId: leftOver.id,
    amountMinor: 50_000,
    categoryId: spentOn.id,
  })
  await writeState(E2E_STATE_ARCHIVED, await signedSession(archivedUser.id))

  // Entries whose account or category was archived later, to be corrected (MON-133).
  const correctingUser = await internalAdapter.createUser(
    {
      email: 'e2e-correcting@example.test',
      name: 'Uživatel s opravami',
      emailVerified: false,
    },
    { method: 'e2e-setup' },
  )
  const [current, oldEuros] = await Promise.all(
    (
      [
        ['Běžný účet', 'CZK'],
        ['Stará eura', 'EUR'],
      ] as const
    ).map(([name, currency]) =>
      createAccount(db, correctingUser.id, {
        name,
        type: 'checking',
        currency,
        openingBalanceMinor: 100_000,
        openedOn: '2026-01-01',
      }),
    ),
  )
  const [eating, oldHobby, oldCar] = await Promise.all(
    ['Jídlo', 'Keramika', 'Auto'].map((name) =>
      createCategory(db, correctingUser.id, { kind: 'expense', name }),
    ),
  )
  const oldFuel = await createCategory(db, correctingUser.id, {
    kind: 'expense',
    name: 'Benzín',
    parentId: oldCar.id,
  })
  for (const input of [
    {
      kind: 'expense',
      accountId: oldEuros.id,
      amountMinor: 1_200,
      categoryId: eating.id,
      what: 'Gelato',
    },
    {
      kind: 'expense',
      accountId: current.id,
      amountMinor: 35_000,
      categoryId: oldHobby.id,
      what: 'Hlína',
    },
    {
      kind: 'expense',
      accountId: current.id,
      amountMinor: 80_000,
      categoryId: oldFuel.id,
      what: 'Natural',
    },
    {
      kind: 'transfer',
      accountId: oldEuros.id,
      amountMinor: 5_000,
      toAccountId: current.id,
      toAmountMinor: 125_000,
      what: 'Zbytek eur',
    },
  ] as const)
    await createTransaction(db, correctingUser.id, crypto.randomUUID(), {
      ...input,
      date: todayInPrague(),
    })
  await updateAccount(db, correctingUser.id, oldEuros.id, { archived: true })
  // With the car goes its subcategory.
  for (const { id } of [oldHobby, oldCar])
    await updateCategory(db, correctingUser.id, id, { archived: true })
  await writeState(E2E_STATE_CORRECTING, await signedSession(correctingUser.id))

  // The design board's everyday accounts (MON-78). Whether the savings count, the test decides.
  const everydayUser = await internalAdapter.createUser(
    {
      email: 'e2e-everyday@example.test',
      name: 'Uživatel s kartou',
      emailVerified: false,
    },
    { method: 'e2e-setup' },
  )
  for (const [name, type, openingBalanceMinor] of [
    ['Karta', 'credit_card', -5_180_000],
    ['Banka', 'checking', 357_000],
    ['Rezerva', 'savings', 12_106_000],
  ] as const)
    await createAccount(db, everydayUser.id, {
      name,
      type,
      currency: 'CZK',
      openingBalanceMinor,
      openedOn: '2026-01-01',
    })
  await createCategory(db, everydayUser.id, { kind: 'expense', name: 'Jídlo' })
  await writeState(E2E_STATE_EVERYDAY, await signedSession(everydayUser.id))

  // Eight accounts to put in order (MON-72), so that Přehled leaves two out.
  const orderUser = await internalAdapter.createUser(
    {
      email: 'e2e-order@example.test',
      name: 'Uživatel s pořadím',
      emailVerified: false,
    },
    { method: 'e2e-setup' },
  )
  for (const [i, [name, type]] of (
    [
      ['Alfa', 'checking'],
      ['Beta', 'checking'],
      ['Gama', 'checking'],
      ['Delta', 'savings'],
      ['Epsilon', 'savings'],
      ['Zeta', 'brokerage'],
      ['Eta', 'managed_fund'],
      ['Théta', 'retirement'],
    ] as const
  ).entries())
    await createAccount(db, orderUser.id, {
      name,
      type,
      currency: 'CZK',
      openingBalanceMinor: (i + 1) * 100_000,
      openedOn: '2026-01-01',
    })
  await writeState(E2E_STATE_ORDER, await signedSession(orderUser.id))

  // Accounts to delete (MON-67), one for each attempt, since deleting has no way back: each has
  // spending of its own and a transfer to an account that stays.
  const deletingUser = await internalAdapter.createUser(
    {
      email: 'e2e-deleting@example.test',
      name: 'Uživatel, který maže',
      emailVerified: false,
    },
    { method: 'e2e-setup' },
  )
  const deletingAccount = async (name: string, openingBalanceMinor: number) =>
    (
      await createAccount(db, deletingUser.id, {
        name,
        type: 'checking',
        currency: 'CZK',
        openingBalanceMinor,
        openedOn: '2026-01-01',
      })
    ).id
  const deletingFood = await createCategory(db, deletingUser.id, {
    kind: 'expense',
    name: 'Jídlo',
  })
  for (const attempt of [1, 2]) {
    const staying = await deletingAccount(`Nový účet ${attempt}`, 1_000_000)
    const going = await deletingAccount(`Zrušený účet ${attempt}`, 700_000)
    await createTransaction(db, deletingUser.id, crypto.randomUUID(), {
      kind: 'expense',
      date: todayInPrague(),
      accountId: going,
      amountMinor: 45_000,
      categoryId: deletingFood.id,
      what: `Nákup ${attempt}`,
    })
    await createTransaction(db, deletingUser.id, crypto.randomUUID(), {
      kind: 'transfer',
      date: todayInPrague(),
      accountId: going,
      toAccountId: staying,
      amountMinor: 200_000,
      what: `Přesun ${attempt}`,
    })
    await updateAccount(db, deletingUser.id, going, { archived: true })
  }
  await writeState(E2E_STATE_DELETING, await signedSession(deletingUser.id))

  // A ledger no test changes, for the sums on Transakce: income, spending and a transfer today,
  // an older day in euros, and one in both currencies.
  const listUser = await internalAdapter.createUser(
    {
      email: 'e2e-list@example.test',
      name: 'Uživatel se seznamem',
      emailVerified: false,
    },
    { method: 'e2e-setup' },
  )
  await seedList(listUser.id)
  await writeState(E2E_STATE_LIST, await signedSession(listUser.id))

  for (const [name, file] of [
    ['long', E2E_STATE_LONG],
    ['long-changing', E2E_STATE_LONG_CHANGING],
  ] as const) {
    const longUser = await internalAdapter.createUser(
      {
        email: `e2e-${name}@example.test`,
        name: 'Uživatel s dlouhým seznamem',
        emailVerified: false,
      },
      { method: 'e2e-setup' },
    )
    await seedLongList(longUser.id)
    await writeState(file, await signedSession(longUser.id))
  }

  // One without a choice, so in English, and one who chose Czech on another device: here nothing
  // is remembered yet. The same ledger, named in their language.
  const englishUser = await internalAdapter.createUser(
    {
      email: 'e2e-english@example.test',
      name: 'English speaker',
      emailVerified: true,
    },
    { method: 'e2e-setup' },
  )
  await seedNamed(englishUser.id, {
    accounts: [
      ...['Everyday', 'Blue card', 'Rainy day fund', 'Travel', 'Index fund'],
      'Old account',
    ],
    categories: ['Food', 'Dining out', 'Housing', 'Salary'],
    payment: 'Rent',
    forecast: ['Cooking at home', 'Meal plan'],
  })
  await writeState(E2E_STATE_ENGLISH, await signedSession(englishUser.id))
  const czechUser = await internalAdapter.createUser(
    {
      email: 'e2e-czech@example.test',
      name: 'Česká uživatelka',
      emailVerified: true,
    },
    { method: 'e2e-setup' },
  )
  await setLanguage(db, czechUser.id, 'cs')
  await seedNamed(czechUser.id, {
    accounts: [
      ...['Běžný účet', 'Modrá karta', 'Rezerva', 'Cesty', 'Indexový fond'],
      'Starý účet',
    ],
    categories: ['Jídlo', 'Restaurace', 'Bydlení', 'Výplata'],
    payment: 'Nájem',
    forecast: ['Vaření doma', 'Obědy v kantýně'],
  })
  await writeState(E2E_STATE_CZECH, await signedSession(czechUser.id))

  const languageUser = await internalAdapter.createUser(
    {
      email: 'e2e-language@example.test',
      name: 'Uživatel dvou jazyků',
      emailVerified: false,
    },
    { method: 'e2e-setup' },
  )
  await writeState(E2E_STATE_LANGUAGE, await signedSession(languageUser.id))

  const numbersUser = await internalAdapter.createUser(
    {
      email: 'e2e-numbers@example.test',
      name: 'Number reader',
      emailVerified: false,
    },
    { method: 'e2e-setup' },
  )
  await seedNamed(numbersUser.id, {
    accounts: [
      ...['Everyday', 'Blue card', 'Rainy day fund', 'Travel', 'Index fund'],
      'Old account',
    ],
    categories: ['Food', 'Dining out', 'Housing', 'Salary'],
    payment: 'Rent',
    forecast: ['Cooking at home', 'Meal plan'],
  })
  await writeState(E2E_STATE_NUMBERS, await signedSession(numbersUser.id))

  const forecastsUser = await internalAdapter.createUser(
    {
      email: 'e2e-forecasts@example.test',
      name: 'Forecaster',
      emailVerified: false,
    },
    { method: 'e2e-setup' },
  )
  await seedForecasts(forecastsUser.id)
  await writeState(E2E_STATE_FORECASTS, await signedSession(forecastsUser.id))

  const descriptionsUser = await internalAdapter.createUser(
    {
      email: 'e2e-descriptions@example.test',
      name: 'Regular shopper',
      emailVerified: false,
    },
    { method: 'e2e-setup' },
  )
  await seedDescriptions(descriptionsUser.id)
  await writeState(
    E2E_STATE_DESCRIPTIONS,
    await signedSession(descriptionsUser.id),
  )

  // One expense yesterday and one today: a month that starts today leaves out the first.
  const monthUser = await internalAdapter.createUser(
    {
      email: 'e2e-month@example.test',
      name: 'Uživatel s výplatou',
      emailVerified: false,
    },
    { method: 'e2e-setup' },
  )
  const monthBank = await createAccount(db, monthUser.id, {
    name: 'Běžný účet',
    type: 'checking',
    currency: 'CZK',
    openingBalanceMinor: 1_000_000,
    openedOn: '2026-01-01',
  })
  await createAccount(db, monthUser.id, {
    name: 'Fond',
    type: 'managed_fund',
    currency: 'CZK',
    openingBalanceMinor: 1_000_000,
    openedOn: '2026-01-01',
  })
  const monthFood = await createCategory(db, monthUser.id, {
    kind: 'expense',
    name: 'Jídlo',
  })
  for (const [daysAgo, amountMinor] of [
    [1, 30_000],
    [0, 10_000],
  ])
    await createTransaction(db, monthUser.id, crypto.randomUUID(), {
      kind: 'expense',
      date: addDays(todayInPrague(), -daysAgo),
      accountId: monthBank.id,
      amountMinor,
      categoryId: monthFood.id,
    })
  await writeState(E2E_STATE_MONTH, await signedSession(monthUser.id))

  // Spending in two categories today, and no budget yet.
  const budgetUser = await internalAdapter.createUser(
    {
      email: 'e2e-budgets@example.test',
      name: 'Uživatel s rozpočtem',
      emailVerified: false,
    },
    { method: 'e2e-setup' },
  )
  const budgetBank = await createAccount(db, budgetUser.id, {
    name: 'Běžný účet',
    type: 'checking',
    currency: 'CZK',
    openingBalanceMinor: 1_000_000,
    openedOn: '2026-01-01',
  })
  for (const [name, amountMinor] of [
    ['Jídlo', 60_000],
    ['Zábava', 34_600],
  ] as const) {
    const { id } = await createCategory(db, budgetUser.id, {
      kind: 'expense',
      name,
    })
    await createTransaction(db, budgetUser.id, crypto.randomUUID(), {
      kind: 'expense',
      date: todayInPrague(),
      accountId: budgetBank.id,
      amountMinor,
      categoryId: id,
    })
  }
  await writeState(E2E_STATE_BUDGETS, await signedSession(budgetUser.id))

  // An account and a category, for entries made without a connection.
  const offlineUser = await internalAdapter.createUser(
    {
      email: 'e2e-offline@example.test',
      name: 'Uživatel bez signálu',
      emailVerified: false,
    },
    { method: 'e2e-setup' },
  )
  await createAccount(db, offlineUser.id, {
    name: 'Karta',
    type: 'checking',
    currency: 'CZK',
    openingBalanceMinor: 1_000_000,
    openedOn: '2026-01-01',
  })
  await createCategory(db, offlineUser.id, { kind: 'expense', name: 'Jídlo' })
  await writeState(E2E_STATE_OFFLINE, await signedSession(offlineUser.id))

  // One account; the tests add theirs, each with a name of its own.
  const picturesUser = await internalAdapter.createUser(
    {
      email: 'e2e-pictures@example.test',
      name: 'Uživatel s obrázky',
      emailVerified: false,
    },
    { method: 'e2e-setup' },
  )
  await createAccount(db, picturesUser.id, {
    name: 'Hotovost',
    type: 'checking',
    currency: 'CZK',
    openedOn: '2026-01-01',
  })
  await writeState(E2E_STATE_PICTURES, await signedSession(picturesUser.id))

  // Two main categories with a subcategory of the same name, and enough others for "Další…".
  const subcategoriesUser = await internalAdapter.createUser(
    {
      email: 'e2e-subcategories@example.test',
      name: 'Uživatel s podkategoriemi',
      emailVerified: false,
    },
    { method: 'e2e-setup' },
  )
  await createAccount(db, subcategoriesUser.id, {
    name: 'Karta',
    type: 'checking',
    currency: 'CZK',
    openingBalanceMinor: 1_000_000,
    openedOn: '2026-01-01',
  })
  for (const [name, icon, subs] of [
    ['Jídlo', 'cart', ['Restaurace a kavárny', 'Ostatní']],
    ['Doprava', 'train', ['Ostatní']],
    ['Auto', 'bolt', ['Benzín', 'Mytí']],
    ['Dárky', 'tag', []],
    ['Zdraví', 'heart', []],
  ] as const) {
    const common = { kind: 'expense', icon } as const
    const main = await createCategory(db, subcategoriesUser.id, {
      ...common,
      name,
    })
    for (const sub of subs)
      await createCategory(db, subcategoriesUser.id, {
        ...common,
        name: sub,
        parentId: main.id,
      })
  }
  await writeState(
    E2E_STATE_SUBCATEGORIES,
    await signedSession(subcategoriesUser.id),
  )

  // Spending straight in a main category and in its subcategories, this month and the last one.
  const partsUser = await internalAdapter.createUser(
    {
      email: 'e2e-parts@example.test',
      name: 'Uživatel se součty',
      emailVerified: false,
    },
    { method: 'e2e-setup' },
  )
  const partsBank = await createAccount(db, partsUser.id, {
    name: 'Karta',
    type: 'checking',
    currency: 'CZK',
    openingBalanceMinor: 1_000_000,
    openedOn: '2026-01-01',
  })
  const partsCategory = (name: string, icon: IconName, parentId?: string) =>
    createCategory(db, partsUser.id, { kind: 'expense', name, icon, parentId })
  const partsFood = await partsCategory('Jídlo', 'cart')
  const partsOut = await partsCategory('Restaurace', 'cup', partsFood.id)
  const partsShop = await partsCategory('Potraviny', 'cart', partsFood.id)
  const partsRide = await partsCategory('Doprava', 'train')
  const partsToday = todayInPrague()
  const partsBefore = addDays(`${partsToday.slice(0, 7)}-01`, -1)
  for (const [category, crowns, date] of [
    [partsFood, 200, partsToday],
    [partsOut, 500, partsToday],
    [partsShop, 300, partsToday],
    [partsRide, 100, partsToday],
    [partsOut, 400, partsBefore],
  ] as const)
    await createTransaction(db, partsUser.id, crypto.randomUUID(), {
      kind: 'expense',
      date,
      accountId: partsBank.id,
      amountMinor: crowns * 100,
      categoryId: category.id,
    })
  await writeState(E2E_STATE_PARTS, await signedSession(partsUser.id))

  // An account and a category, and no recurring payment yet.
  const recurringUser = await internalAdapter.createUser(
    {
      email: 'e2e-recurring@example.test',
      name: 'Uživatel s platbami',
      emailVerified: false,
    },
    { method: 'e2e-setup' },
  )
  await createAccount(db, recurringUser.id, {
    name: 'Běžný účet',
    type: 'checking',
    currency: 'CZK',
    openingBalanceMinor: 1_000_000,
    openedOn: '2026-01-01',
  })
  await createAccount(db, recurringUser.id, {
    name: 'Spoření',
    type: 'savings',
    currency: 'CZK',
    openedOn: '2026-01-01',
  })
  await createCategory(db, recurringUser.id, {
    kind: 'expense',
    name: 'Služby',
  })
  await writeState(E2E_STATE_RECURRING, await signedSession(recurringUser.id))

  // Dollars have a rate, 20 Kč at the end of last month and 25 Kč today. Euros have none, which
  // the sums on Transakce rely on.
  const displayUser = await internalAdapter.createUser(
    {
      email: 'e2e-display@example.test',
      name: 'Uživatel s dolary',
      emailVerified: false,
    },
    { method: 'e2e-setup' },
  )
  const now = todayInPrague()
  const monthEnd = addDays(`${now.slice(0, 7)}-01`, -1)
  for (const [day, rateMilli] of [
    [monthEnd, 20_000],
    [now, 25_000],
  ] as const) {
    await db
      .insert(exchangeRate)
      .values({ validFor: day, currency: 'USD', amount: 1, rateMilli })
    await db.insert(exchangeRateDay).values({ day, validFor: day })
  }
  const displayBank = await createAccount(db, displayUser.id, {
    name: 'Běžný účet',
    type: 'checking',
    currency: 'CZK',
    openingBalanceMinor: 1_000_000,
    openedOn: `${monthEnd.slice(0, 7)}-01`,
  })
  const displayFood = await createCategory(db, displayUser.id, {
    kind: 'expense',
    name: 'Jídlo',
  })
  await createTransaction(db, displayUser.id, crypto.randomUUID(), {
    kind: 'expense',
    date: now,
    accountId: displayBank.id,
    amountMinor: 100_000,
    categoryId: displayFood.id,
  })
  await saveBudget(db, displayUser.id, now.slice(0, 7), crypto.randomUUID(), {
    name: 'Jídlo',
    icon: 'cart',
    color: 'sage',
    categoryIds: [displayFood.id],
    amountMinor: 200_000,
  })
  await writeState(E2E_STATE_DISPLAY, await signedSession(displayUser.id))

  // Names in English, so any Czech on this user's screens is the app's own.
  /** Past entries for quick add's search (MON-113), the oldest first. */
  async function seedDescriptions(userId: string) {
    const account = await createAccount(db, userId, {
      name: 'Bank',
      type: 'checking',
      currency: 'CZK',
      openingBalanceMinor: 1_000_000,
      openedOn: '2026-01-01',
    })
    const ids = new Map<string, string>()
    for (const [kind, name] of [
      ['expense', 'Groceries'],
      ['expense', 'Gifts'],
      ['expense', 'Alarm'],
      ['expense', 'Nursery'],
      ['income', 'Salary'],
    ] as const)
      ids.set(name, (await createCategory(db, userId, { kind, name })).id)
    for (const [kind, what, category, daysAgo] of [
      ['expense', 'Albert', 'Groceries', 9],
      ['expense', 'Day care', 'Nursery', 8],
      ['income', 'Albert refund', 'Salary', 7],
      ['expense', 'Káva s Janou', 'Groceries', 6],
      ['expense', 'Lunch with Albert', 'Groceries', 5],
      ['expense', 'Toy shop', 'Groceries', 4],
      ['expense', 'toy shop', 'Gifts', 3],
    ] as const)
      await createTransaction(db, userId, crypto.randomUUID(), {
        kind,
        date: addDays(todayInPrague(), -daysAgo),
        accountId: account.id,
        amountMinor: 10_000,
        categoryId: ids.get(category)!,
        what,
      })
    await updateCategory(db, userId, ids.get('Nursery')!, { archived: true })
  }

  async function seedNamed(
    userId: string,
    names: {
      accounts: string[]
      categories: string[]
      payment: string
      /** Its name and what it is compared with. */
      forecast: [string, string]
    },
  ) {
    const [bankName, cardName, savingsName, travelName, fundName, oldName] =
      names.accounts
    const [foodName, outName, homeName, payName] = names.categories
    const today = todayInPrague()
    const account = (
      name: string,
      type: AccountType,
      openingBalanceMinor: number,
      currency: Currency = 'CZK',
    ) =>
      createAccount(db, userId, {
        name,
        type,
        currency,
        openingBalanceMinor,
        openedOn: '2026-01-01',
      })
    const everyday = await account(bankName, 'checking', 123_450)
    const card = await account(cardName, 'credit_card', -50_000)
    const savings = await account(savingsName, 'savings', 2_000_000)
    await account(travelName, 'checking', 12_000, 'EUR')
    await account(fundName, 'managed_fund', 5_000_000)
    const old = await account(oldName, 'checking', 0)
    await updateAccount(db, userId, old.id, { archived: true })
    const category = (name: string, parentId?: string) =>
      createCategory(db, userId, { kind: 'expense', name, parentId })
    const food = await category(foodName)
    const out = await category(outName, food.id)
    const home = await category(homeName)
    const pay = await createCategory(db, userId, {
      kind: 'income',
      name: payName,
    })
    for (const [kind, categoryId, accountId, amountMinor, daysAgo] of [
      ['income', pay.id, everyday.id, 4_000_000, 40],
      ['expense', food.id, card.id, 45_000, 40],
      ['expense', food.id, card.id, 30_000, 0],
      ['expense', out.id, card.id, 25_000, 0],
      ['expense', home.id, everyday.id, 90_000, 1],
    ] as const)
      await createTransaction(db, userId, crypto.randomUUID(), {
        kind,
        categoryId,
        accountId,
        amountMinor,
        date: addDays(today, -daysAgo),
      })
    await createTransaction(db, userId, crypto.randomUUID(), {
      kind: 'transfer',
      accountId: everyday.id,
      toAccountId: savings.id,
      amountMinor: 10_000,
      date: today,
    })
    for (const [category, amountMinor] of [
      [food, 50_000],
      [home, 500_000],
    ] as const)
      await saveBudget(db, userId, today.slice(0, 7), crypto.randomUUID(), {
        name: category.name,
        icon: 'cart',
        color: 'sage',
        categoryIds: [category.id],
        amountMinor,
      })
    await createRecurring(db, userId, crypto.randomUUID(), {
      everyMonths: 1,
      entry: {
        kind: 'expense',
        what: names.payment,
        accountId: everyday.id,
        categoryId: home.id,
        amountMinor: 90_000,
        date: today,
      },
    })
    await saveForecast(db, userId, today, crypto.randomUUID(), {
      name: names.forecast[0],
      categoryId: food.id,
      comparedWith: names.forecast[1],
      startsOn: addDays(today, -40),
      months: 12,
      repeats: false,
      costMinor: 5_000_000,
    })
  }

  /** A ticket for 100 Kč every ten days, against a pass; one just begun and one that ended. */
  async function seedForecasts(userId: string) {
    const today = todayInPrague()
    const account = await createAccount(db, userId, {
      name: 'Everyday',
      type: 'checking',
      currency: 'CZK',
      openedOn: addDays(today, -500),
    })
    const [tickets, books] = [
      await createCategory(db, userId, { kind: 'expense', name: 'Tickets' }),
      await createCategory(db, userId, { kind: 'expense', name: 'Books' }),
    ]
    for (let daysAgo = 9; daysAgo < 100; daysAgo += 10)
      await createTransaction(db, userId, crypto.randomUUID(), {
        kind: 'expense',
        date: addDays(today, -daysAgo),
        accountId: account.id,
        amountMinor: 10_000,
        categoryId: tickets.id,
        what: `Ticket ${daysAgo} days ago`,
      })
    for (const [name, categoryId, comparedWith, startsOn, costMinor] of [
      ['Last year', books.id, 'Library card', monthsAfter(today, -14), 90_000],
      ['Tickets or a pass', tickets.id, 'Yearly pass', addDays(today, -99)],
      ['Books this year', books.id, 'Library card', addDays(today, -4)],
    ] as const)
      await saveForecast(db, userId, today, crypto.randomUUID(), {
        name,
        categoryId,
        comparedWith,
        startsOn,
        months: 12,
        repeats: false,
        costMinor: costMinor ?? 1_000_000,
      })
  }

  /** Three entries of 100 Kč on each of the last 80 days, and one from 200 days ago. */
  async function seedLongList(userId: string) {
    const today = todayInPrague()
    const [bank, old] = await Promise.all(
      ['Běžný účet', 'Starý účet'].map((name) =>
        createAccount(db, userId, {
          name,
          type: 'checking',
          currency: 'CZK',
          openedOn: addDays(today, -300),
        }),
      ),
    )
    const food = await createCategory(db, userId, {
      kind: 'expense',
      name: 'Jídlo',
    })
    const add = (accountId: string, daysAgo: number, what: string) =>
      createTransaction(db, userId, crypto.randomUUID(), {
        kind: 'expense',
        date: addDays(today, -daysAgo),
        accountId,
        amountMinor: 10_000,
        categoryId: food.id,
        what,
      })
    for (let day = 0; day < 80; day++)
      for (const what of ['Rohlíky', 'Oběd', 'Večeře'])
        await add(bank.id, day, what)
    await add(old.id, 200, 'Nejstarší nákup')
  }

  async function seedList(userId: string) {
    const [bank, card, euro] = await Promise.all(
      (
        [
          ['Běžný účet', 'checking', 'CZK'],
          ['Karta', 'credit_card', 'CZK'],
          ['Cesty', 'checking', 'EUR'],
        ] as const
      ).map(([name, type, currency]) =>
        createAccount(db, userId, {
          name,
          type,
          currency,
          openedOn: '2026-01-01',
        }),
      ),
    )
    const food = await createCategory(db, userId, {
      kind: 'expense',
      name: 'Jídlo',
    })
    const pay = await createCategory(db, userId, {
      kind: 'income',
      name: 'Mzda',
    })
    const today = todayInPrague()
    await createTransaction(db, userId, crypto.randomUUID(), {
      kind: 'income',
      date: today,
      accountId: bank.id,
      amountMinor: 200_000,
      categoryId: pay.id,
      what: 'Výplata',
    })
    await createTransaction(db, userId, crypto.randomUUID(), {
      kind: 'expense',
      date: today,
      accountId: card.id,
      amountMinor: 50_000,
      categoryId: food.id,
      what: 'Nákup',
    })
    await createTransaction(db, userId, crypto.randomUUID(), {
      kind: 'transfer',
      date: today,
      accountId: bank.id,
      toAccountId: card.id,
      amountMinor: 30_000,
      what: 'Splátka',
    })
    await createTransaction(db, userId, crypto.randomUUID(), {
      kind: 'expense',
      date: '2026-03-10',
      accountId: euro.id,
      amountMinor: 1_200,
      categoryId: food.id,
      what: 'Oběd ve Vídni',
    })
    // Crowns and euros on one day, which has no total without a rate.
    await createTransaction(db, userId, crypto.randomUUID(), {
      kind: 'expense',
      date: '2026-02-10',
      accountId: bank.id,
      amountMinor: 10_000,
      categoryId: food.id,
      what: 'Svačina',
      note: 'Účtenka v peněžence',
    })
    await createTransaction(db, userId, crypto.randomUUID(), {
      kind: 'expense',
      date: '2026-02-10',
      accountId: euro.id,
      amountMinor: 500,
      categoryId: food.id,
      what: 'Káva na letišti',
    })
  }

  async function seededUser(email: string, statePath: string) {
    const user = await internalAdapter.createUser(
      { email, name: 'Testovací uživatel', emailVerified: false },
      { method: 'e2e-setup' },
    )
    await seedLedger(user.id)
    await writeState(statePath, await signedSession(user.id))
  }

  async function seedLedger(userId: string) {
    const today = todayInPrague()
    const bank = await createAccount(db, userId, {
      name: 'Běžný účet',
      type: 'checking',
      currency: 'CZK',
      openingBalanceMinor: 5_000_000,
      openedOn: '2026-01-01',
    })
    const card = await createAccount(db, userId, {
      name: 'Karta',
      type: 'credit_card',
      currency: 'CZK',
      openedOn: '2026-01-01',
    })
    await createAccount(db, userId, {
      name: 'Fond',
      type: 'managed_fund',
      currency: 'CZK',
      openingBalanceMinor: 1_000_000,
      openedOn: '2026-01-01',
    })
    const food = await createCategory(db, userId, {
      kind: 'expense',
      name: 'Jídlo',
    })
    await createCategory(db, userId, { kind: 'expense', name: 'Doprava' })
    await createCategory(db, userId, { kind: 'income', name: 'Mzda' })
    // The card was used last, so quick add pre-fills it (AC-1).
    await createTransaction(db, userId, crypto.randomUUID(), {
      kind: 'expense',
      date: today,
      accountId: bank.id,
      amountMinor: 5_000,
      categoryId: food.id,
      what: 'Pečivo',
    })
    // Deliberate: created_at has millisecond precision, so the pause keeps the card's entry the
    // newest and makes it the last used account that quick add pre-fills.
    await new Promise((resolve) => setTimeout(resolve, 5))
    await createTransaction(db, userId, crypto.randomUUID(), {
      kind: 'expense',
      date: today,
      accountId: card.id,
      amountMinor: 25_000,
      categoryId: food.id,
      what: 'Oběd',
    })
  }
}

async function writeState(path: string, cookie: string) {
  await writeFile(
    path,
    JSON.stringify({
      cookies: [
        {
          name: 'better-auth.session_token',
          value: cookie,
          domain: 'localhost',
          path: '/',
          expires: -1,
          httpOnly: true,
          secure: false,
          sameSite: 'Lax',
        },
      ],
      origins: [],
    }),
  )
}

// The smaller personas: first days, in debt, and edge cases. `usr-new` has no ledger at all.
import {
  addDays,
  addMonths,
  lastDayOf,
  monthOf,
} from '../src/server/money/calendar.ts'
import { CALENDAR_MONTH, type Day } from '../src/server/money/types.ts'
import { expense, income, transfer, type SeedLedger } from './helpers.ts'

/** usr-no-entries: the first account, opened today, and nothing entered yet. */
export function noEntriesLedger(today: Day): SeedLedger {
  return {
    accounts: [
      {
        key: 'fresh-acc-checking',
        name: 'Nový běžný účet',
        type: 'checking',
        currency: 'CZK',
        openingBalanceMinor: 18_500_00,
        openedOn: today,
      },
    ],
    categories: [],
    transactions: [],
    values: [],
  }
}

/** usr-first-days: one account opened five days ago, so averages have no history. */
export function firstDaysLedger(today: Day): SeedLedger {
  return {
    // Thinks in euros (R-23).
    displayCurrency: 'EUR',
    // The one person who chose Czech (R-25, ADR 0016).
    language: 'cs',
    accounts: [
      {
        key: 'first-acc-checking',
        name: 'Můj účet',
        type: 'checking',
        currency: 'CZK',
        openingBalanceMinor: 12_400_00,
        openedOn: addDays(today, -5),
      },
    ],
    categories: [
      { key: 'first-cat-food', kind: 'expense', name: 'Jídlo' },
      { key: 'first-cat-transport', kind: 'expense', name: 'Doprava' },
    ],
    transactions: [
      expense(
        'first-tx-lunch',
        addDays(today, -1),
        'first-acc-checking',
        'first-cat-food',
        165_00,
        { what: 'Oběd' },
      ),
      expense(
        'first-tx-ticket',
        today,
        'first-acc-checking',
        'first-cat-transport',
        40_00,
        { what: 'Jízdenka' },
      ),
    ],
    values: [],
  }
}

/** usr-in-debt: debts above assets, and every due investment value entered (no reminder). */
export function inDebtLedger(today: Day): SeedLedger {
  const current = monthOf(today, CALENDAR_MONTH)
  const start = `${addMonths(current, -4)}-01`
  const months = [-4, -3, -2, -1].map((n) => addMonths(current, n))
  return {
    // Their payday (R-31).
    monthStart: 9,
    // Tried the comma and went back to a space between thousands (MON-112).
    numberFormat: 'space',
    accounts: [
      {
        key: 'debt-acc-checking',
        name: 'Účet u banky',
        type: 'checking',
        currency: 'CZK',
        openingBalanceMinor: 4_000_00,
        openedOn: start,
      },
      {
        key: 'debt-acc-card',
        name: 'Karta',
        type: 'credit_card',
        currency: 'CZK',
        openingBalanceMinor: -62_000_00,
        openedOn: start,
      },
      {
        key: 'debt-acc-crypto',
        name: 'Kryptopeněženka',
        type: 'crypto',
        currency: 'CZK',
        openingBalanceMinor: 3_000_00,
        openedOn: start,
        valueReminder: 'never',
      },
    ],
    categories: [
      { key: 'debt-cat-living', kind: 'expense', name: 'Živobytí' },
      { key: 'debt-cat-pay', kind: 'income', name: 'Výplata' },
    ],
    transactions: [
      ...months.flatMap((month) => [
        income(
          `debt-tx-pay:${month}`,
          `${month}-09`,
          'debt-acc-checking',
          'debt-cat-pay',
          24_000_00,
        ),
        // Spends more than the pay: "Ušetřeno" is negative, and the account ends overdrawn.
        expense(
          `debt-tx-living:${month}`,
          `${month}-15`,
          'debt-acc-checking',
          'debt-cat-living',
          24_600_00,
        ),
        transfer(
          `debt-tx-card:${month}`,
          `${month}-20`,
          'debt-acc-checking',
          'debt-acc-card',
          1_500_00,
        ),
      ]),
      expense(
        'debt-tx-today',
        today,
        'debt-acc-card',
        'debt-cat-living',
        740_00,
      ),
    ],
    values: months.map((month, i) => ({
      account: 'debt-acc-crypto',
      month,
      // Fell to nothing: a stored zero is a value, not a missing one.
      valueMinor: [3_000_00, 1_200_00, 150_00, 0][i],
    })),
    // Less than today's entry alone, so the whole budget is over on any day.
    budgets: [
      {
        key: 'debt-bud-living',
        name: 'Živobytí',
        icon: 'cart',
        color: 'sage',
        categories: ['debt-cat-living'],
        amounts: [{ validFrom: addMonths(current, -4), amountMinor: 500_00 }],
      },
    ],
  }
}

/** usr-edge: shapes that break layouts and assumptions. */
export function edgeLedger(today: Day): SeedLedger {
  const longName =
    'Dlouhý název účtu, který se na úzkou obrazovku telefonu v žádném případě nevejde'
  const start = `${addMonths(monthOf(today, CALENDAR_MONTH), -2)}-01`
  return {
    displayCurrency: 'USD',
    // Chose English, which others get without choosing (R-25, ADR 0016).
    language: 'en',
    // A comma between thousands, in amounts up to billions (MON-112).
    numberFormat: 'comma',
    // Closed last month's reminder, so it is due without a card (R-9, MON-73).
    remindersClosedFor: addMonths(monthOf(today, CALENDAR_MONTH), -1),
    // Counts archived accounts in net worth, a debt among them (MON-68).
    includeArchived: true,
    budgets: [
      {
        key: 'edge-bud-untouched',
        name: 'Zatím nic',
        icon: 'umbrella',
        color: 'stone',
        categories: ['edge-cat-nothing'],
        amounts: [
          {
            validFrom: addMonths(monthOf(today, CALENDAR_MONTH), -1),
            amountMinor: 987_654_321_00,
          },
        ],
      },
    ],
    // The longest texts and the largest cost, with nothing spent.
    forecasts: [
      {
        key: 'edge-fc-longest',
        name: 'Nejdelší možný název předpovědi, 40 zn.!',
        category: 'edge-cat-nothing',
        comparedWith: 'Nejdelší srovnání!',
        startsOn: start,
        months: 24,
        repeats: true,
        costs: [{ validFrom: start, amountMinor: 9_999_999_99 }],
      },
    ],
    // An order of their own (MON-72): on Accounts, and another on Overview across the groups.
    accountOrder: ['edge-acc-usd', 'edge-acc-long-name'],
    overviewOrder: ['edge-acc-large', 'edge-acc-usd', 'edge-acc-long-name'],
    accounts: [
      {
        key: 'edge-acc-long-name',
        name: longName,
        type: 'checking',
        currency: 'CZK',
        openingBalanceMinor: 0,
        openedOn: start,
      },
      {
        key: 'edge-acc-large',
        name: 'Miliony',
        type: 'savings',
        currency: 'CZK',
        openingBalanceMinor: 1_234_567_890_12,
        openedOn: start,
        // Billions in the everyday balance (ADR 0020).
        everyday: true,
      },
      {
        key: 'edge-acc-future',
        name: 'Účet od příštího měsíce',
        type: 'checking',
        currency: 'CZK',
        openingBalanceMinor: 5_000_00,
        openedOn: `${addMonths(monthOf(today, CALENDAR_MONTH), 1)}-01`,
      },
      {
        key: 'edge-acc-usd',
        name: 'Dolary',
        type: 'checking',
        currency: 'USD',
        openingBalanceMinor: 100_00,
        openedOn: start,
      },
      {
        key: 'edge-acc-eur',
        name: 'Eura',
        type: 'savings',
        currency: 'EUR',
        openingBalanceMinor: 100_00,
        openedOn: start,
      },
      // Never given a value: every month carries the opening one.
      {
        key: 'edge-acc-never-valued',
        name: 'Fond bez hodnot',
        type: 'managed_fund',
        currency: 'CZK',
        openingBalanceMinor: 7_500_00,
        // Four months ago, so its first value every three months is already due (R-9).
        openedOn: `${addMonths(monthOf(today, CALENDAR_MONTH), -4)}-01`,
        valueReminder: 'quarterly',
      },
      {
        key: 'edge-acc-archived-debt',
        name: 'Zrušená karta s dluhem',
        type: 'credit_card',
        currency: 'CZK',
        openingBalanceMinor: -2_500_00,
        openedOn: start,
        archived: true,
      },
      // Its entry can still be corrected, in euros (MON-133).
      {
        key: 'edge-acc-archived-eur',
        name: 'Zrušený účet v eurech',
        type: 'checking',
        currency: 'EUR',
        openingBalanceMinor: 12_00,
        openedOn: start,
        archived: true,
      },
      // Deleted: only its transfer with an account that stays is left (MON-67).
      {
        key: 'edge-acc-deleted',
        name: 'Zrušené spoření',
        type: 'savings',
        currency: 'CZK',
        openingBalanceMinor: 3_000_00,
        openedOn: start,
        deleted: true,
      },
      // Two whose type was changed (MON-69): a current account with spending that became an
      // investment, and a fund that became savings and kept its values, unused.
      {
        key: 'edge-acc-was-current',
        name: 'Půjčka, dřív běžný účet',
        type: 'private_debt',
        currency: 'CZK',
        openingBalanceMinor: 20_000_00,
        openedOn: start,
      },
      {
        key: 'edge-acc-was-fund',
        name: 'Spoření, dřív fond',
        type: 'savings',
        currency: 'CZK',
        openingBalanceMinor: 9_000_00,
        openedOn: start,
      },
    ],
    categories: [
      {
        key: 'edge-cat-long',
        kind: 'expense',
        name: 'Mimořádně dlouhý název kategorie, která se nevejde na jeden řádek',
      },
      { key: 'edge-cat-same-name', kind: 'expense', name: 'Dary' },
      // Nothing spent, against a budget as wide as they get (MON-101).
      { key: 'edge-cat-nothing', kind: 'expense', name: 'Bez útrat' },
      { key: 'edge-cat-same-name-income', kind: 'income', name: 'Dary' },
    ],
    transactions: [
      expense(
        'edge-tx-smallest',
        today,
        'edge-acc-long-name',
        'edge-cat-same-name',
        1,
      ),
      expense(
        'edge-tx-archived-eur',
        addDays(today, -5),
        'edge-acc-archived-eur',
        'edge-cat-same-name',
        12_00,
        { what: 'Zmrzlina u moře' },
      ),
      transfer(
        'edge-tx-deleted-account',
        addDays(today, -4),
        'edge-acc-deleted',
        'edge-acc-long-name',
        3_000_00,
      ),
      expense(
        'edge-tx-was-current',
        addDays(today, -40),
        'edge-acc-was-current',
        'edge-cat-same-name',
        1_500_00,
        { what: 'Utraceno před změnou typu' },
      ),
      expense(
        'edge-tx-large',
        addDays(today, -1),
        'edge-acc-large',
        'edge-cat-long',
        98_765_432_10,
        { what: 'Dům' },
      ),
      expense(
        'edge-tx-future',
        addDays(today, 6),
        'edge-acc-long-name',
        'edge-cat-same-name',
        300_00,
        { what: 'Zapsáno dopředu' },
      ),
      expense(
        'edge-tx-month-end',
        lastDayOf(
          addMonths(monthOf(today, CALENDAR_MONTH), -1),
          CALENDAR_MONTH,
        ),
        'edge-acc-long-name',
        'edge-cat-same-name',
        120_00,
        { what: 'Poslední den měsíce' },
      ),
      income(
        'edge-tx-gift',
        today,
        'edge-acc-long-name',
        'edge-cat-same-name-income',
        500_00,
      ),
      transfer(
        'edge-tx-usd-to-eur',
        addDays(today, -3),
        'edge-acc-usd',
        'edge-acc-eur',
        50_00,
        { toAmountMinor: 43_10 },
      ),
      expense(
        'edge-tx-long-text',
        addDays(today, -2),
        'edge-acc-long-name',
        'edge-cat-long',
        42_00,
        {
          what: 'Nejdelšímožnéslovobezjedinémezerykteréseneumízalomit'.repeat(
            2,
          ),
          note: 'Dlouhá poznámka. '.repeat(29).trim(),
        },
      ),
    ],
    values: [
      {
        account: 'edge-acc-was-current',
        month: addMonths(monthOf(today, CALENDAR_MONTH), -1),
        valueMinor: 18_500_00,
      },
      {
        account: 'edge-acc-was-fund',
        month: addMonths(monthOf(today, CALENDAR_MONTH), -1),
        valueMinor: 9_640_00,
      },
    ],
    recurring: [
      {
        key: 'edge-rec-long-name',
        entry: transfer(
          'edge-rec-long-name',
          today,
          'edge-acc-long-name',
          'edge-acc-large',
          1_234_567_89,
          { what: longName },
        ).input,
      },
    ],
  }
}
